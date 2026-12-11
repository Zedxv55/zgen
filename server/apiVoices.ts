import fs from 'fs/promises';
import path from 'path';
import freeVoices from '../src/data/freeVoices.json' with { type: 'json' };
import { BUILTIN_VOICES } from '../src/utils/studioLogic.js';

/** รายชื่อเสียงที่เรียกผ่าน API ได้ (เสียงหลักของเว็บ + เสียงของ zgen free) */
export interface ApiVoice {
  id: string;
  name: string;
  model: 'zgen-v1' | 'zgen-free';
  language: string;
  thai: boolean;
  description: string;
}

export const API_VOICES: ApiVoice[] = [
  ...BUILTIN_VOICES.map(
    (v): ApiVoice => ({ id: v.id, name: v.name, model: 'zgen-v1', language: 'ไทย', thai: true, description: v.description })
  ),
  ...freeVoices.map(
    (v): ApiVoice => ({ id: v.id, name: v.name, model: 'zgen-free', language: v.langName, thai: v.thai, description: v.desc })
  ),
];

/** หาเสียงจาก id หรือชื่อ ถ้าไม่ระบุเสียง ใช้เสียงแรกของรุ่นนั้น */
export function findApiVoice(voice: unknown, model?: string): ApiVoice | null {
  const pool = model ? API_VOICES.filter((v) => v.model === model) : API_VOICES;
  const want = typeof voice === 'string' ? voice.trim().toLowerCase() : '';
  if (!want || want === 'default') return pool[0] ?? null;
  return pool.find((v) => v.id.toLowerCase() === want) ?? pool.find((v) => v.name.toLowerCase() === want) ?? null;
}

const loaded = new Map<string, string>();

/** ไฟล์เสียงต้นแบบของเสียงหลัก เป็น data URL */
export async function builtinReference(id: string): Promise<{ audio: string; text: string } | null> {
  const voice = BUILTIN_VOICES.find((v) => v.id === id);
  if (!voice) return null;
  let audio = loaded.get(id);
  if (!audio) {
    const file = path.basename(voice.audioUrl.split('?')[0]);
    for (const dir of ['public', 'dist']) {
      const data = await fs.readFile(path.join(process.cwd(), dir, 'voices', file)).catch(() => null);
      if (data) {
        audio = `data:audio/mpeg;base64,${data.toString('base64')}`;
        loaded.set(id, audio);
        break;
      }
    }
  }
  if (!audio) throw new Error(`ไม่พบไฟล์เสียงต้นแบบ ${voice.audioUrl}`);
  return { audio, text: voice.referenceText };
}

