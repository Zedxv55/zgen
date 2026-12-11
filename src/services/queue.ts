import { useSyncExternalStore } from 'react';
import { joinAudio, splitText } from '../utils/longText';
import { countChars } from '../utils/studioLogic';
import { saveGenerationRecord } from './firestoreService';
import { bumpClip } from './live';
import { putClip } from './localStore';
import { RateLimitError, requestSpeechGeneration } from './ttsClient';

/**
 * คิวสร้างเสียง ทำทีละงาน บทยาวแบ่งเป็นท่อนแล้วรวมเป็นไฟล์เดียว ติดลิมิตก็รอแล้วทำต่อเอง
 * อยู่นอก React จึงทำต่อแม้ผู้ใช้เปลี่ยนหน้า (ปิดหรือรีเฟรชแท็บแล้วหาย)
 */
export interface JobInput {
  uid: string;
  email: string;
  modelId: string;
  modelName: string;
  text: string;
  voiceName: string;
  /** รหัสเสียงของเว็บ ใช้นับยอดนิยม (เสียงส่วนตัว = ว่าง) */
  voiceId?: string;
  cloned: boolean;
  /** รหัสเสียงที่ส่งให้เซิร์ฟเวอร์ (zgen free หรือเสียงในตัวของรุ่น) */
  voice?: string;
  /** ไฟล์เสียงต้นแบบ */
  reference?: () => Promise<string | undefined>;
  referenceText?: string;
  speed?: number;
  pitch?: number;
  /** ตัวอักษรสูงสุดต่อท่อน */
  chunk: number;
}

export interface Job extends JobInput {
  id: string;
  parts: string[];
  done: number;
  state: 'wait' | 'work' | 'fail';
  /** เวลาที่จะลองใหม่ (ms) เมื่อกำลังรอลิมิต */
  resumeAt: number;
  error: string;
}

export interface Finished {
  id: string;
  uid: string;
  blob: Blob;
  url: string;
  text: string;
  voiceName: string;
  modelName: string;
  at: number;
}

interface State {
  jobs: Job[];
  finished: Finished[];
}

/** ท่อนสั้นเสร็จไว ล้มแล้วเสียเวลาน้อย และทุกท่อนเสียงสม่ำเสมอกว่า */
const PART_CHARS = 1500;
const KEEP_FINISHED = 8;
const MAX_WAITS = 60;

let state: State = { jobs: [], finished: [] };
const listeners = new Set<() => void>();
const audio = new Map<string, Blob[]>();
let running = false;
let no = 0;

function set(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((f) => f());
}
const patch = (id: string, p: Partial<Job>) => set({ jobs: state.jobs.map((j) => (j.id === id ? { ...j, ...p } : j)) });
const find = (id: string) => state.jobs.find((j) => j.id === id);

export const useQueue = (): State =>
  useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => void listeners.delete(f);
    },
    () => state
  );

export function enqueue(input: JobInput): void {
  const parts = splitText(input.text, input.chunk > PART_CHARS && countChars(input.text) > input.chunk ? PART_CHARS : input.chunk);
  if (!parts.length) return;
  set({ jobs: [...state.jobs, { ...input, id: `job-${++no}`, parts, done: 0, state: 'wait', resumeAt: 0, error: '' }] });
  void run();
}

export function cancelJob(id: string): void {
  audio.delete(id);
  set({ jobs: state.jobs.filter((j) => j.id !== id) });
}

/** ทำต่อจากท่อนที่ค้าง */
export function retryJob(id: string): void {
  patch(id, { state: 'wait', error: '' });
  void run();
}

/** ออกจากระบบ: ทิ้งงานและเสียงทั้งหมดของบัญชีนั้น */
export function clearQueue(): void {
  audio.clear();
  state.finished.forEach((f) => URL.revokeObjectURL(f.url));
  set({ jobs: [], finished: [] });
}

const warn = (e: BeforeUnloadEvent) => e.preventDefault();

async function run(): Promise<void> {
  if (running) return;
  running = true;
  window.addEventListener('beforeunload', warn);
  try {
    for (;;) {
      const job = state.jobs.find((j) => j.state === 'wait');
      if (!job) break;
      patch(job.id, { state: 'work' });
      const started = Date.now();
      try {
        await work(job);
      } catch (err) {
        if (!find(job.id)) continue; // ถูกยกเลิกไปแล้ว
        const error = err instanceof Error ? err.message : 'สร้างเสียงไม่สำเร็จ';
        patch(job.id, { state: 'fail', error, resumeAt: 0 });
        void record(job, `gen_${Date.now().toString(36)}${no}`, 'error', Date.now() - started, error);
      }
    }
  } finally {
    running = false;
    window.removeEventListener('beforeunload', warn);
  }
}

async function work(job: Job): Promise<void> {
  const started = Date.now();
  const reference = await job.reference?.();
  const blobs = audio.get(job.id) || [];
  audio.set(job.id, blobs);
  let id = '';
  let waits = 0;
  let tries = 0;
  let cost = 0;
  while (blobs.length < job.parts.length) {
    if (!find(job.id)) return;
    try {
      const res = await requestSpeechGeneration({
        modelId: job.modelId,
        text: job.parts[blobs.length],
        voice: job.voice,
        referenceAudioBase64: reference,
        referenceText: reference ? job.referenceText : undefined,
        speed: job.speed,
        pitch: job.pitch,
      });
      URL.revokeObjectURL(res.audioObjectUrl);
      id = res.id;
      tries = 0;
      cost += res.cost;
      blobs.push(res.audioBlob);
      patch(job.id, { done: blobs.length, resumeAt: 0 });
    } catch (err) {
      if (err instanceof RateLimitError && waits++ < MAX_WAITS) {
        // เผื่อสุ่มนิดหน่อย คนที่รออยู่จะได้ไม่กลับมาพร้อมกันหมด
        const ms = err.retryAfterSec * 1000 + Math.random() * 1500;
        patch(job.id, { resumeAt: Date.now() + ms });
        await pause(job.id, ms);
        patch(job.id, { resumeAt: 0 });
      } else if (job.parts.length > 1 && !(err instanceof RateLimitError) && tries++ < 2) {
        await pause(job.id, 3000);
      } else throw err;
    }
  }
  if (!find(job.id)) return;
  const blob = await joinAudio(blobs);
  const finalId = id || `gen_${Date.now().toString(36)}${no}`;
  const item: Finished = { id: finalId, uid: job.uid, blob, url: URL.createObjectURL(blob), text: job.text, voiceName: job.voiceName, modelName: job.modelName, at: Date.now() };
  audio.delete(job.id);
  state.finished.slice(KEEP_FINISHED - 1).forEach((f) => URL.revokeObjectURL(f.url));
  set({ jobs: state.jobs.filter((j) => j.id !== job.id), finished: [item, ...state.finished.slice(0, KEEP_FINISHED - 1)] });
  void putClip({ id: finalId, uid: job.uid, blob, at: item.at, text: job.text, voice: job.voiceName, model: job.modelName }).catch(() => {});
  void bumpClip(countChars(job.text), job.voiceId);
  void record(job, finalId, 'success', Date.now() - started, undefined, cost);
}

/** รอ แต่เลิกรอทันทีถ้างานถูกยกเลิก */
async function pause(id: string, ms: number): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end && find(id)) await new Promise((r) => setTimeout(r, 250));
}

function record(job: Job, id: string, status: 'success' | 'error', durationMs: number, error?: string, cost = 0): Promise<unknown> {
  const params = {
    id,
    uid: job.uid,
    userEmail: job.email,
    modelId: job.modelId,
    modelName: job.modelName,
    text: job.text,
    voice: job.voiceName.slice(0, 120),
    isCloned: job.cloned,
    chars: countChars(job.text),
    cost,
    status,
    durationMs,
    error: error?.slice(0, 900),
  };
  return saveGenerationRecord(params).catch(() => {});
}
