import { collection, getDocs, limit, orderBy, query, startAfter, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { GenerationRecord } from '../types/studio';
import { addRecord, type Usage } from '../utils/usageMath';
import { getCache, setCache } from './localStore';

export * from '../utils/usageMath';

/**
 * สถิติการใช้งานรายคน (เฉพาะแอดมิน)
 * อ่านประวัติทั้งหมดครั้งเดียวแล้วจำผลไว้ในเครื่อง ครั้งต่อไปอ่านเฉพาะรายการใหม่
 * จึงไม่เปลืองโควตา Firestore แม้มีประวัติหลายแสนรายการ
 */
const KEY = 'usage-v1';
const PAGE = 1000;

const empty = (): Usage => ({ people: {}, errors: {}, recentErrors: [], cursor: null, at: 0 });

export async function loadUsage(onProgress?: (read: number) => void, fresh = false): Promise<Usage> {
  const u = fresh ? empty() : (await getCache<Usage>(KEY).catch(() => undefined)) || empty();
  let read = 0;
  for (;;) {
    const base = query(collection(db, 'generations'), orderBy('createdAt', 'asc'), limit(PAGE));
    const snap = await getDocs(u.cursor ? query(base, startAfter(new Timestamp(u.cursor.s, u.cursor.n))) : base);
    for (const d of snap.docs) {
      const g = d.data() as GenerationRecord;
      const t = g.createdAt as Timestamp | null;
      if (!t?.toDate) continue;
      addRecord(u, g, t.toDate());
      u.cursor = { s: t.seconds, n: t.nanoseconds };
    }
    read += snap.size;
    onProgress?.(read);
    if (snap.size < PAGE) break;
  }
  u.at = Date.now();
  await setCache(KEY, u).catch(() => {});
  return u;
}

