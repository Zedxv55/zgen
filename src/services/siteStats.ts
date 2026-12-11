import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';

/**
 * ตัวเลขผู้ใช้จริงบนหน้าปก
 *
 * คนที่ยังไม่ล็อกอินนับผู้ใช้เองไม่ได้ (กฎ Firestore) จึงให้เบราว์เซอร์ของแอดมินนับ
 * แล้วเก็บผลรวมไว้ที่ system/config ซึ่งเปิดให้ทุกคนอ่าน
 * เก็บเป็น JSON ในช่อง updatedBy เพราะกฎปัจจุบันไม่รับช่องใหม่ (จำกัด 254 ตัวอักษร)
 * มีแต่ยอดรวม ไม่มีชื่อหรืออีเมลของใคร
 */
export interface SiteStats {
  users: number;
  clips: number;
  /** ตัวอักษรที่สร้างทั้งหมด (0 = แอดมินยังไม่เคยเปิดหน้าสรุป) */
  chars: number;
  /** จำนวนครั้งที่ใช้งานต่อวัน เก่าไปใหม่ */
  days: number[];
  /** เวลาที่นับ (วินาที) */
  at: number;
}

const DAYS = 14;

export function parseStats(raw: string | undefined): SiteStats | null {
  try {
    const v = JSON.parse(raw || '') as { u?: unknown; c?: unknown; d?: unknown; t?: unknown; h?: unknown };
    const days = Array.isArray(v.d) ? v.d.map(Number) : [];
    if (![v.u, v.c, v.t].every((n) => Number.isFinite(n)) || days.some((n) => !Number.isFinite(n))) return null;
    return { users: Number(v.u), clips: Number(v.c), chars: Math.max(0, Number(v.h) || 0), days, at: Number(v.t) };
  } catch {
    return null;
  }
}

/** ปัดลงให้พูดว่า "มากกว่า N" ได้จริง คืน 0 ถ้ายังน้อยเกินไป */
export function moreThan(n: number): number {
  const step = n > 1000 ? 100 : n > 100 ? 50 : 10;
  return Math.max(0, Math.floor((n - 1) / step) * step);
}

/** นับใหม่ (แอดมินเท่านั้น) ข้ามถ้าเพิ่งนับไปไม่ถึงชั่วโมง chars = ยอดตัวอักษรล่าสุดจากหน้าสรุป (ไม่ส่ง = ใช้ค่าเดิม) */
export async function refreshSiteStats(force = false, newChars?: number): Promise<SiteStats | null> {
  const ref = doc(db, 'system', 'config');
  const snap = await getDoc(ref);
  const old = parseStats(snap.data()?.updatedBy as string | undefined);
  const chars = newChars ?? old?.chars ?? 0;
  const save = async (s: SiteStats) => {
    const updatedBy = JSON.stringify({ u: s.users, c: s.clips, d: s.days, t: s.at, h: s.chars });
    if (snap.exists()) await updateDoc(ref, { updatedBy, updatedAt: serverTimestamp() });
    else await setDoc(ref, { allowSignups: true, announcement: '', updatedBy, updatedAt: serverTimestamp() });
    return s;
  };
  if (!force && old && Date.now() / 1000 - old.at < 3600) return old.chars === chars ? old : save({ ...old, chars });

  const count = async (q: Parameters<typeof getCountFromServer>[0]) => (await getCountFromServer(q)).data().count;
  const gens = collection(db, 'generations');
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  const dayStart = (i: number) => {
    const d = new Date(midnight);
    d.setDate(d.getDate() - (DAYS - 1 - i));
    return Timestamp.fromDate(d);
  };
  const [users, webClips, ...webDays] = await Promise.all([
    count(query(collection(db, 'users'))),
    count(query(gens, where('status', '==', 'success'))),
    ...Array.from({ length: DAYS }, (_, i) =>
      count(query(gens, where('createdAt', '>=', dayStart(i)), where('createdAt', '<', dayStart(i + 1))))
    ),
  ]);
  // รวมการใช้ผ่าน API ถ้าอ่านได้
  const api = collection(db, 'apiUsage');
  const [apiClips, ...apiDays] = await Promise.all([
    count(query(api)),
    ...Array.from({ length: DAYS }, (_, i) =>
      count(query(api, where('createdAt', '>=', dayStart(i)), where('createdAt', '<', dayStart(i + 1))))
    ),
  ]).catch(() => [0]);
  const clips = webClips + apiClips;
  const days = webDays.map((n, i) => n + (apiDays[i] || 0));
  return save({ users, clips, chars, days, at: Math.floor(Date.now() / 1000) });
}
