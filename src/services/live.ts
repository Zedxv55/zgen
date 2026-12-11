import { doc, FieldPath, getDoc, increment, setDoc, updateDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { db } from '../lib/firebase';

/**
 * ตัวเลขสด (Firestore live/site): ผู้ใช้ ครั้งที่สร้าง ตัวอักษร คนเข้าชม
 * ทุกคนช่วยกันบวกทีละ 1 ตามที่กฎ Firestore ยอม อ่านผ่าน /api/live ที่จำไว้ 15 วินาที
 * แอดมินเปิดหน้าสรุปเมื่อไหร่ ตัวเลขถูกแก้ให้ตรงกับของจริง (syncLive)
 */
export interface Live {
  users: number;
  clips: number;
  chars: number;
  views: number;
  /** วัน (เวลาไทย เช่น 2026-12-9 ไม่เติมศูนย์) -> จำนวนครั้ง */
  days: Record<string, number>;
  viewDays: Record<string, number>;
}

const EVERY = 20_000;
export const KEEP_DAYS = 14;
const ref = () => doc(db, 'live', 'site');

/** ต้องตรงกับ today() ใน firestore.rules และ liveDay ใน server/publicData.ts */
export function liveDay(at: Date | number = Date.now()): string {
  const t = new Date(Number(at) + 7 * 3_600_000);
  return `${t.getUTCFullYear()}-${t.getUTCMonth() + 1}-${t.getUTCDate()}`;
}
export const lastDays = (map: Record<string, number>): number[] =>
  Array.from({ length: KEEP_DAYS }, (_, i) => map[liveDay(Date.now() - (KEEP_DAYS - 1 - i) * 86_400_000)] || 0);

export async function fetchLive(): Promise<Live | null> {
  const r = await fetch('/api/live');
  if (!r.ok || !r.headers.get('content-type')?.includes('json')) throw new Error('live');
  return ((await r.json()) as { live: Live | null }).live;
}

/** ตัวเลขสด อัปเดตเองตอนเปิดหน้านี้ค้างไว้ */
export function useLive(): Live | null {
  const [live, setLive] = useState<Live | null>(null);
  useEffect(() => {
    let on = true;
    const ask = () => {
      if (document.visibilityState === 'visible') fetchLive().then((l) => on && l && setLive(l)).catch(() => {});
    };
    ask();
    const t = setInterval(ask, EVERY);
    document.addEventListener('visibilitychange', ask);
    return () => {
      on = false;
      clearInterval(t);
      document.removeEventListener('visibilitychange', ask);
    };
  }, []);
  return live;
}

export const bumpClip = (chars: number) =>
  updateDoc(ref(), 'clips', increment(1), 'chars', increment(Math.min(50_000, Math.max(1, chars))), new FieldPath('days', liveDay()), increment(1)).catch(() => {});

export const bumpUser = () => updateDoc(ref(), 'users', increment(1)).catch(() => {});

/** นับคนเข้าชมวันละครั้งต่อเบราว์เซอร์ (ไม่นับตอนทดสอบในเครื่อง) */
export function countVisit(): void {
  if (/^(localhost|127\.|\[::1\])/.test(window.location.hostname)) return;
  try {
    if (localStorage.getItem('zgen:visit') === liveDay()) return;
    localStorage.setItem('zgen:visit', liveDay());
  } catch {
    return;
  }
  void fetch('/api/visit', { method: 'POST' }).catch(() => {});
}

/** แอดมิน: ตั้งตัวเลขให้ตรงกับที่นับจริง ไม่แตะยอดคนเข้าชม */
export async function syncLive(real: { users: number; counted: boolean; clips: number; chars: number; days: Record<string, number> }): Promise<void> {
  const old = (await getDoc(ref())).data() as Live | undefined;
  const { users, counted, ...rest } = real;
  if (!old) return setDoc(ref(), { ...rest, users, views: 0, viewDays: {} });
  const recent = Object.fromEntries(Object.entries(old.viewDays || {}).filter(([d]) => Date.now() - new Date(d.replace(/-/g, '/')).getTime() < 40 * 86_400_000));
  await updateDoc(ref(), {
    ...rest,
    // เพิ่งนับจริงใช้เลขนั้น ไม่งั้นห้ามทำให้เลขถอยหลัง
    users: counted ? users : Math.max(users, old.users || 0),
    viewDays: recent,
  });
}
