import type { GenerationRecord } from '../types/studio';
import { isAdminEmail } from './studioLogic';

export interface PersonUsage {
  email: string;
  first: number;
  /** วัน (YYYY-MM-DD) -> [ครั้ง, คำ] */
  days: Record<string, [number, number]>;
}

export interface Usage {
  people: Record<string, PersonUsage>;
  errors: Record<string, number>;
  recentErrors: Array<{ email: string; message: string; at: number }>;
  cursor: { s: number; n: number } | null;
  /** เวลาที่อ่านล่าสุด */
  at: number;
}

const segmenter = 'Segmenter' in Intl ? new Intl.Segmenter('th', { granularity: 'word' }) : null;

/** นับคำจริง ตัดคำภาษาไทยได้ ไม่นับแท็กอารมณ์ */
export function countWords(text: string): number {
  const clean = text.replace(/\[[a-z ]+\]/gi, ' ');
  if (!segmenter) return clean.split(/\s+/).filter(Boolean).length;
  let n = 0;
  for (const s of segmenter.segment(clean)) if (s.isWordLike) n++;
  return n;
}

export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addRecord(u: Usage, g: Pick<GenerationRecord, 'uid' | 'userEmail' | 'text' | 'status' | 'error'>, when: Date): void {
  const day = dayKey(when);
  if (g.status !== 'success') {
    u.errors[day] = (u.errors[day] || 0) + 1;
    u.recentErrors = [{ email: g.userEmail || '', message: g.error || '', at: when.getTime() }, ...u.recentErrors].slice(0, 20);
    return;
  }
  const p = (u.people[g.uid] ||= { email: '', first: when.getTime(), days: {} });
  if (g.userEmail) p.email = g.userEmail;
  p.first = Math.min(p.first, when.getTime());
  const d = (p.days[day] ||= [0, 0]);
  d[0] += 1;
  d[1] += countWords(g.text || '');
}

export interface Rank {
  uid: string;
  email: string;
  words: number;
  clips: number;
  /** จำนวนวันที่เข้ามาใช้ */
  activeDays: number;
  /** ใช้มาแล้วกี่วัน นับจากครั้งแรก */
  sinceDays: number;
}

/** จัดอันดับตามจำนวนคำ days = ย้อนหลังกี่วัน (0 = ทั้งหมด) */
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
        words: used.reduce((a, [, v]) => a + v[1], 0),
        clips: used.reduce((a, [, v]) => a + v[0], 0),
        activeDays: used.length,
        sinceDays: Math.max(1, Math.ceil((now.getTime() - p.first) / 86_400_000)),
      };
    })
    .filter((r) => r.clips > 0)
    .sort((a, b) => b.words - a.words || b.clips - a.clips);
}

/** อีเมลแบบให้คนนอกดู: เห็นแค่ 2 ตัวหน้า ความยาวจุดเท่ากันทุกคน */
export const maskEmail = (email: string) => `${(email || '??').slice(0, 2)}${'.'.repeat(14)}`;
