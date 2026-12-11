import { collection, doc, getDoc, getDocs, limit, orderBy, query, startAfter, Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { GenerationRecord } from '../types/studio';
import { addRecord, addUse, type Usage } from '../utils/usageMath';
import { getCache, setCache } from './localStore';

export * from '../utils/usageMath';

/**
 * สถิติการใช้งานรายคน (เฉพาะแอดมิน) รวมหน้าเว็บ (generations) กับ API (apiUsage)
 * อ่านทั้งหมดครั้งเดียวแล้วจำผลไว้ในเครื่อง ครั้งต่อไปอ่านเฉพาะรายการใหม่
 * จึงไม่เปลืองโควตา Firestore แม้มีประวัติหลายแสนรายการ
 */
const KEY = 'usage-v2';
const PAGE = 1000;

const empty = (): Usage => ({ people: {}, errors: {}, recentErrors: [], cursor: null, apiCursor: null, at: 0 });

async function readNew(
  name: string,
  from: Usage['cursor'],
  each: (data: Record<string, unknown>, when: Date, at: NonNullable<Usage['cursor']>) => void,
  onPage?: (size: number) => void
): Promise<void> {
  let cursor = from;
  for (;;) {
    const base = query(collection(db, name), orderBy('createdAt', 'asc'), limit(PAGE));
    const snap = await getDocs(cursor ? query(base, startAfter(new Timestamp(cursor.s, cursor.n))) : base);
    for (const d of snap.docs) {
      const data = d.data();
      const t = data.createdAt as Timestamp | null;
      if (!t?.toDate) continue;
      cursor = { s: t.seconds, n: t.nanoseconds };
      each(data, t.toDate(), cursor);
    }
    onPage?.(snap.size);
    if (snap.size < PAGE) break;
  }
}

/** force = อ่านรายการใหม่ทันที ไม่งั้นใช้ของเดิมถ้าเพิ่งอ่านไม่ถึง 10 นาที */
export async function loadUsage(onProgress?: (read: number) => void, force = false): Promise<Usage> {
  const u = (await getCache<Usage>(KEY).catch(() => undefined)) || empty();
  if (!force && u.at && Date.now() - u.at < 600_000) return u;
  let read = 0;
  await readNew(
    'generations',
    u.cursor,
    (g, when, at) => {
      addRecord(u, g as unknown as GenerationRecord, when);
      u.cursor = at;
    },
    (n) => onProgress?.((read += n))
  );
  try {
    await readNew('apiUsage', u.apiCursor, (g, when, at) => {
      addUse(u, String(g.uid), Number(g.chars) || 0, when);
      u.apiCursor = at;
    });
    u.apiBlocked = false;
  } catch {
    u.apiBlocked = true;
  }
  // คนที่ใช้แต่ API ยังไม่รู้อีเมล
  await Promise.all(
    Object.entries(u.people)
      .filter(([, p]) => !p.email)
      .map(async ([uid, p]) => {
        const email = (await getDoc(doc(db, 'users', uid)).catch(() => null))?.data()?.email;
        if (typeof email === 'string') p.email = email;
      })
  );
  u.at = Date.now();
  await setCache(KEY, u).catch(() => {});
  return u;
}
