import { collection, doc, documentId, getDoc, getDocs, limit, orderBy, query, Timestamp, where } from 'firebase/firestore';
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
const KEY = 'usage-v4';
const PAGE = 1000;

const empty = (): Usage => ({ people: {}, errors: {}, recentErrors: [], cursor: null, apiCursor: null, at: 0 });

/**
 * อ่านต่อจากเอกสารล่าสุดด้วยรหัสเอกสาร (gen_ ตามด้วยเวลา จึงเรียงตามเวลาเอง)
 * ฐานข้อมูลอ่านเฉพาะเอกสารใหม่ ไม่ต้องกวาดทั้งชุดเหมือนการเรียงด้วย createdAt
 */
async function readNew(
  name: string,
  from: string | null,
  each: (data: Record<string, unknown>, when: Date, id: string) => void,
  onPage?: (size: number) => void
): Promise<void> {
  let last = from;
  for (;;) {
    const range = last ? [where(documentId(), '>', last), where(documentId(), '<', 'gen_\uf8ff')] : [];
    const snap = await getDocs(query(collection(db, name), ...range, orderBy(documentId()), limit(PAGE)));
    for (const d of snap.docs) {
      const data = d.data();
      if (d.id.startsWith('gen_')) last = d.id;
      const t = data.createdAt as Timestamp | null;
      if (t?.toDate) each(data, t.toDate(), d.id);
    }
    onPage?.(snap.size);
    if (snap.size < PAGE) break;
    // หน้าแรก (ไม่มีจุดเริ่ม) อ่านต่อจากเอกสารสุดท้ายของหน้า
    if (!last) last = snap.docs[snap.docs.length - 1].id;
  }
}

/** force = อ่านรายการใหม่ทันที ไม่งั้นใช้ของเดิมถ้าเพิ่งอ่านไม่ถึง 10 นาที */
export async function loadUsage(onProgress?: (read: number) => void, force = false): Promise<Usage> {
  const u = (await getCache<Usage>(KEY).catch(() => undefined)) || empty();
  if (!force && u.at && Date.now() - u.at < 600_000) return u;
  let read = 0;
  await readNew(
    'generations',
    u.lastId ?? null,
    (g, when, id) => {
      addRecord(u, g as unknown as GenerationRecord, when);
      u.lastId = id;
    },
    (n) => onProgress?.((read += n))
  );
  try {
    await readNew('apiUsage', u.apiLastId ?? null, (g, when, id) => {
      addUse(u, String(g.uid), Number(g.chars) || 0, when);
      u.apiLastId = id;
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
