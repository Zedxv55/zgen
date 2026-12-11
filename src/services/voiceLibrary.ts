import { collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { SharedVoice } from '../types/studio';
import { blobToDataUrl } from '../utils/audioUtils';
import { getCache, setCache } from './localStore';
import { generateSafeId } from '../utils/studioLogic';

/**
 * คลังเสียงกลาง: แอดมินเพิ่ม ทุกคนใช้ได้
 * โปรเจกต์นี้ไม่มี Firebase Storage จึงเก็บเสียงใน Firestore โดยหั่นเป็นชิ้น (เอกสารละไม่เกิน 1MB)
 *   sharedVoices/{id}      ข้อมูลเสียง  audioUrl = "db:{id}-r" (ต้นแบบ)  previewUrl = "db:{id}-p" (ตัวอย่าง)
 *   voiceAudio/{key}-{n}   เนื้อเสียง base64 ชิ้นที่ n
 */
const CHUNK = 700_000;

export const isPermissionError = (err: unknown) =>
  String((err as { code?: string })?.code || err).toLowerCase().includes('permission');

async function writeAudio(key: string, dataUrl: string): Promise<void> {
  const batch = writeBatch(db);
  for (let n = 0; n * CHUNK < dataUrl.length; n++) {
    batch.set(doc(db, 'voiceAudio', `${key}-${n}`), {
      key,
      n,
      data: dataUrl.slice(n * CHUNK, (n + 1) * CHUNK),
      createdAt: serverTimestamp(),
    });
  }
  await batch.commit();
}

/**
 * ไฟล์เสียงใหญ่ (อ่าน 1 ไฟล์ = โควตา Firestore หลายร้อยหน่วย) จึงลองตามลำดับ:
 * จำไว้ในเครื่อง → CDN ของเว็บ → อ่านฐานข้อมูลทีละชิ้นด้วยชื่อเอกสาร (ห้ามค้นด้วย where เพราะจะกวาดทุกไฟล์)
 */
async function loadAudio(key: string): Promise<string> {
  const saved = await getCache<string>(`voice:${key}`).catch(() => undefined);
  if (saved) return saved;
  let url = '';
  const res = await fetch(`/api/voice-file/${encodeURIComponent(key)}`).catch(() => null);
  if (res?.ok && res.headers.get('content-type')?.startsWith('audio/')) url = await blobToDataUrl(await res.blob());
  for (let n = 0; !url || (n > 0 && url.length === n * CHUNK); n++) {
    const part = (await getDoc(doc(db, 'voiceAudio', `${key}-${n}`))).data()?.data as string | undefined;
    if (!part) break;
    url += part;
  }
  if (!url) throw new Error('ไม่พบไฟล์เสียงนี้');
  void setCache(`voice:${key}`, url).catch(() => {});
  return url;
}

async function deleteAudio(url: string | undefined): Promise<void> {
  if (!url?.startsWith('db:')) return;
  for (let n = 0; n < 10; n++) {
    const ref = doc(db, 'voiceAudio', `${url.slice(3)}-${n}`);
    if (!(await getDoc(ref)).exists()) break;
    await deleteDoc(ref);
  }
}

const loaded = new Map<string, Promise<string>>();

/** แปลงที่อยู่ "db:..." เป็น data URL ที่เล่นได้ ที่อยู่แบบอื่นคืนค่าเดิม */
export function resolveAudio(url: string): Promise<string> {
  if (!url.startsWith('db:')) return Promise.resolve(url);
  const key = url.slice(3);
  let hit = loaded.get(key);
  if (!hit) {
    hit = loadAudio(key);
    hit.catch(() => loaded.delete(key));
    loaded.set(key, hit);
  }
  return hit;
}

let voicesHit: { at: number; list: SharedVoice[] } | null = null;

export async function listVoices(includeHidden = false): Promise<SharedVoice[]> {
  if (!includeHidden && voicesHit && Date.now() - voicesHit.at < 600_000) return voicesHit.list;
  const all = collection(db, 'sharedVoices');
  const snap = await getDocs(includeHidden ? query(all) : query(all, where('enabled', '==', true)));
  const list = snap.docs.map((d) => d.data() as SharedVoice).sort((a, b) => a.order - b.order);
  voicesHit = { at: Date.now(), list: list.filter((v) => v.enabled) };
  return list;
}

export async function addVoice(p: {
  name: string;
  script: string;
  wav: Blob;
  seconds: number;
  order: number;
}): Promise<SharedVoice> {
  const id = generateSafeId('sv');
  const voice = {
    id,
    name: p.name.slice(0, 80),
    description: '',
    referenceText: p.script.slice(0, 2000),
    storagePath: 'db',
    audioUrl: `db:${id}-r`,
    durationSec: Math.max(1, Math.round(p.seconds)),
    mimeType: 'audio/wav',
    enabled: true,
    order: p.order,
    createdBy: 'admin',
  };
  voicesHit = null;
  await writeAudio(`${id}-r`, await blobToDataUrl(p.wav));
  await setDoc(doc(db, 'sharedVoices', id), { ...voice, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  return { ...voice, createdAt: new Date(), updatedAt: new Date() };
}

export async function setPreview(id: string, audio: Blob, old?: string): Promise<string> {
  // ชื่อใหม่ทุกครั้ง กันเครื่องที่โหลดตัวอย่างเก่าไว้แล้วได้ไฟล์เดิม
  const key = `${id}-p${Date.now().toString(36)}`;
  await writeAudio(key, await blobToDataUrl(audio));
  await updateDoc(doc(db, 'sharedVoices', id), { previewUrl: `db:${key}`, updatedAt: serverTimestamp() });
  await deleteAudio(old).catch(() => {});
  voicesHit = null;
  return `db:${key}`;
}

export async function updateVoice(
  id: string,
  patch: Partial<Pick<SharedVoice, 'name' | 'description' | 'enabled' | 'order'>>
): Promise<void> {
  voicesHit = null;
  await updateDoc(doc(db, 'sharedVoices', id), { ...patch, updatedAt: serverTimestamp() });
}

export async function removeVoice(v: SharedVoice): Promise<void> {
  voicesHit = null;
  await deleteDoc(doc(db, 'sharedVoices', v.id));
  await deleteAudio(v.audioUrl);
  await deleteAudio(v.previewUrl);
}
