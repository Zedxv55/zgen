import type { VoiceProfile } from '../types/studio';

/**
 * ที่เก็บข้อมูลในเบราว์เซอร์ของผู้ใช้เอง (IndexedDB)
 *  - clips  เสียงที่สร้าง เก็บชั่วคราวแล้วลบเอง ไม่ขึ้นเซิร์ฟเวอร์
 *  - voices เสียงที่ผู้ใช้อัดไว้โคลน อยู่ในเครื่องของเจ้าของเท่านั้น
 *  - cache  ข้อมูลสรุปของแอดมิน
 */
export interface LocalClip {
  id: string;
  uid: string;
  blob: Blob;
  at: number;
  text?: string;
  voice?: string;
  model?: string;
}

type LocalVoice = Omit<VoiceProfile, 'createdAt'> & { at: number };

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ||= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('zgen', 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('clips', { keyPath: 'id' });
      req.result.createObjectStore('voices', { keyPath: 'id' });
      req.result.createObjectStore('cache');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).catch((err) => {
    opening = null;
    throw err;
  });
  return opening;
}

async function run<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(store, mode).objectStore(store));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const putClip = (clip: LocalClip) => run('clips', 'readwrite', (s) => s.put(clip));
export const deleteClip = (id: string) => run('clips', 'readwrite', (s) => s.delete(id));

/** เสียงที่ยังไม่หมดอายุของผู้ใช้คนนี้ พร้อมลบอันที่หมดอายุแล้วทิ้ง */
export async function liveClips(uid: string, keepMinutes: number): Promise<LocalClip[]> {
  const all = (await run('clips', 'readonly', (s) => s.getAll())) as LocalClip[];
  const limit = Date.now() - keepMinutes * 60_000;
  await Promise.all(all.filter((c) => c.at < limit).map((c) => deleteClip(c.id)));
  return all.filter((c) => c.at >= limit && c.uid === uid);
}

export async function saveMyVoice(p: {
  uid: string;
  name: string;
  dataUrl: string;
  durationSec: number;
  mimeType: string;
}): Promise<VoiceProfile> {
  const voice: LocalVoice = {
    id: `my-${Date.now().toString(36)}`,
    uid: p.uid,
    name: p.name,
    referenceText: '',
    storagePath: '',
    audioUrl: p.dataUrl,
    durationSec: Math.round(p.durationSec),
    mimeType: p.mimeType,
    consentConfirmed: true,
    at: Date.now(),
  };
  await run('voices', 'readwrite', (s) => s.put(voice));
  return { ...voice, createdAt: new Date(voice.at) };
}

export async function myVoices(uid: string): Promise<VoiceProfile[]> {
  const all = (await run('voices', 'readonly', (s) => s.getAll())) as LocalVoice[];
  return all
    .filter((v) => v.uid === uid)
    .sort((a, b) => b.at - a.at)
    .map((v) => ({ ...v, createdAt: new Date(v.at) }));
}

export const deleteMyVoice = (id: string) => run('voices', 'readwrite', (s) => s.delete(id));

export const getCache = <T,>(key: string) => run('cache', 'readonly', (s) => s.get(key)) as Promise<T | undefined>;
export const setCache = (key: string, value: unknown) => run('cache', 'readwrite', (s) => s.put(value, key));
