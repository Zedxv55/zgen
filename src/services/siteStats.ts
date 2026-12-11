import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { usesById } from '../data/voices';
import type { VoiceEdit } from '../site/content';
import { isPermissionError, listVoices } from './voiceLibrary';
import { liveDay, syncLive } from './live';
import { dayKey, totalChars, type Usage } from '../utils/usageMath';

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
  /** ตัวเลขสดยังใช้ไม่ได้ เพราะฐานข้อมูลยังไม่ได้อัปเดตกฎ */
  liveBlocked?: boolean;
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

/** อัปเดตตัวเลขหน้าปก จากสถิติที่แอดมินอ่านไว้แล้ว นับจำนวนผู้ใช้ใหม่อย่างมากชั่วโมงละครั้ง */
export async function refreshSiteStats(u: Usage, force = false, edits: VoiceEdit[] = []): Promise<SiteStats | null> {
  const ref = doc(db, 'system', 'config');
  const snap = await getDoc(ref);
  const old = parseStats(snap.data()?.updatedBy as string | undefined);
  const stale = force || !old || Date.now() / 1000 - old.at >= 3600;
  const perDay = new Map<string, number>();
  let clips = 0;
  for (const p of Object.values(u.people)) {
    for (const [d, [n]] of Object.entries(p.days)) {
      perDay.set(d, (perDay.get(d) || 0) + n);
      clips += n;
    }
  }
  const days = Array.from({ length: DAYS }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (DAYS - 1 - i));
    return perDay.get(dayKey(d)) || 0;
  });
  const chars = totalChars(u);
  // ตั้งตัวเลขสดให้ตรงของจริง เฉพาะเมื่อเพิ่งอ่านมา (ของเก่าจะทำให้ตัวเลขถอยหลัง)
  const setLive = async (users: number, counted: boolean): Promise<boolean> => {
    if (Date.now() - u.at > 20_000) return false;
    const liveDays = Object.fromEntries(
      Array.from({ length: DAYS }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - i);
        return [liveDay(d), perDay.get(dayKey(d)) || 0] as const;
      }).filter(([, n]) => n > 0)
    );
    const voices = usesById(u.voices || {}, await listVoices(true).catch(() => []), edits);
    return syncLive({ users, counted, clips, chars, days: liveDays, voices }).then(
      () => false,
      (err) => isPermissionError(err)
    );
  };
  if (!stale && old.chars === chars && old.clips === clips) return { ...old, liveBlocked: await setLive(old.users, false) };
  const users = stale ? (await getCountFromServer(query(collection(db, 'users')))).data().count : old.users;
  const stats: SiteStats = { users, clips, chars, days, at: stale ? Math.floor(Date.now() / 1000) : old.at };
  const updatedBy = JSON.stringify({ u: users, c: clips, d: days, t: stats.at, h: chars });
  if (snap.exists()) await updateDoc(ref, { updatedBy, updatedAt: serverTimestamp() });
  else await setDoc(ref, { allowSignups: true, announcement: '', updatedBy, updatedAt: serverTimestamp() });
  return { ...stats, liveBlocked: await setLive(users, stale) };
}
