import type { GenerationRecord } from '../types/studio';
import { countChars, isAdminEmail } from './studioLogic';

export interface PersonUsage {
  email: string;
  first: number;
  /** วัน (YYYY-MM-DD) -> [ครั้ง, ตัวอักษร] */
  days: Record<string, [number, number]>;
}

export interface Usage {
  people: Record<string, PersonUsage>;
  errors: Record<string, number>;
  recentErrors: Array<{ email: string; message: string; at: number }>;
  cursor: { s: number; n: number } | null;
  /** รหัสเอกสารล่าสุดที่อ่านแล้ว */
  lastId?: string | null;
  apiLastId?: string | null;
  /** อ่านการใช้ผ่าน API ถึงไหนแล้ว */
  apiCursor: { s: number; n: number } | null;
  /** อ่านการใช้ผ่าน API ไม่ได้ เพราะยังไม่ได้อัปเดตกฎฐานข้อมูล */
  apiBlocked?: boolean;
  /** "f:ชื่อ" (zgen free) หรือ "s:ชื่อ" (รุ่นอื่น) -> ใช้ไปกี่ครั้ง */
  voices?: Record<string, number>;
  /** เวลาที่อ่านล่าสุด */
  at: number;
}

export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addRecord(u: Usage, g: Pick<GenerationRecord, 'uid' | 'userEmail' | 'text' | 'status' | 'error'> & Partial<Pick<GenerationRecord, 'voice' | 'modelName' | 'isCloned'>>, when: Date): void {
  const day = dayKey(when);
  if (g.status !== 'success') {
    u.errors[day] = (u.errors[day] || 0) + 1;
    u.recentErrors = [{ email: g.userEmail || '', message: g.error || '', at: when.getTime() }, ...u.recentErrors].slice(0, 20);
    return;
  }
  if (g.voice && !g.isCloned) {
    const k = `${/free/i.test(g.modelName || '') ? 'f' : 's'}:${g.voice.replace(/^library:/, '')}`;
    u.voices = { ...u.voices, [k]: (u.voices?.[k] || 0) + 1 };
  }
  addUse(u, g.uid, countChars((g.text || '').trim()), when, g.userEmail);
}

/** นับการใช้สำเร็จ 1 ครั้ง ไม่ว่าจากหน้าเว็บหรือ API */
export function addUse(u: Usage, uid: string, chars: number, when: Date, email?: string): void {
  const p = (u.people[uid] ||= { email: '', first: when.getTime(), days: {} });
  if (email) p.email = email;
  p.first = Math.min(p.first, when.getTime());
  const d = (p.days[dayKey(when)] ||= [0, 0]);
  d[0] += 1;
  d[1] += chars;
}

/** ตัวอักษรที่ทุกคนสร้างรวมกัน */
export const totalChars = (u: Usage): number =>
  Object.values(u.people).reduce((a, p) => a + Object.values(p.days).reduce((b, [, c]) => b + c, 0), 0);

export interface Rank {
  uid: string;
  email: string;
  chars: number;
  clips: number;
  /** จำนวนวันที่เข้ามาใช้ */
  activeDays: number;
  /** ใช้มาแล้วกี่วัน นับจากครั้งแรก */
  sinceDays: number;
}

/** จัดอันดับตามจำนวนตัวอักษร days = ย้อนหลังกี่วัน (0 = ทั้งหมด) */
export function rankPeople(u: Usage, days: number, includeAdmins: boolean, now = new Date()): Rank[] {
  const from = new Date(now);
  from.setDate(from.getDate() - days + 1);
  const min = days ? dayKey(from) : '';
  return Object.entries(u.people)
    .filter(([, p]) => includeAdmins || !isAdminEmail(p.email))
    .map(([uid, p]) => {
      const used = Object.entries(p.days).filter(([d]) => d >= min);
      return {
        uid,
        email: p.email,
        chars: used.reduce((a, [, v]) => a + v[1], 0),
        clips: used.reduce((a, [, v]) => a + v[0], 0),
        activeDays: used.length,
        sinceDays: Math.max(1, Math.ceil((now.getTime() - p.first) / 86_400_000)),
      };
    })
    .filter((r) => r.clips > 0)
    .sort((a, b) => b.chars - a.chars || b.clips - a.clips);
}

/** อีเมลแบบให้คนนอกดู: เห็นแค่ 2 ตัวหน้า ความยาวจุดเท่ากันทุกคน */
export const maskEmail = (email: string) => `${(email || '??').slice(0, 2)}${'.'.repeat(14)}`;
