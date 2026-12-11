import type { VoiceEdit } from '../site/content';
import type { SharedVoice, TTSModel, VoiceProfile } from '../types/studio';
import { BUILTIN_VOICES, usesFreePool } from '../utils/studioLogic';
import freeVoices from './freeVoices.json';

/** studio = เสียงของ zgen v1 (โคลนจากไฟล์), free = เสียงของ zgen free */
export type VoicePool = 'studio' | 'free';

export interface VoiceItem {
  id: string;
  name: string;
  pool: VoicePool;
  kind: 'builtin' | 'shared' | 'native' | 'mine' | 'free';
  desc: string;
  gender: 'm' | 'f' | '';
  lang: string;
  langName: string;
  region: string;
  cats: string[];
  /** อ่านภาษาไทยได้ */
  thai: boolean;
  previewUrl: string;
  audioUrl?: string;
  referenceText?: string;
  nativeVoiceId?: string;
  featured?: boolean;
  badge?: string;
}

const THAI = { lang: 'th', langName: 'ไทย', region: '', thai: true } as const;

const BUILTIN_CATS: Record<string, string[]> = {
  'builtin-liam': ['general', 'social', 'news'],
  'builtin-atlas': ['story'],
  'builtin-saga': ['story'],
};

type FreeVoice = Pick<VoiceItem, 'id' | 'name' | 'lang' | 'langName' | 'region' | 'cats' | 'desc' | 'thai'> & { gender: string };

const FREE: VoiceItem[] = (freeVoices as FreeVoice[]).map((v) => ({
  ...v,
  gender: v.gender as 'm' | 'f',
  pool: 'free',
  kind: 'free',
  previewUrl: `/api/voice-preview/${v.id}`,
}));

const BUILTIN: VoiceItem[] = BUILTIN_VOICES.map((v) => ({
  ...THAI,
  id: v.id,
  name: v.name,
  pool: 'studio',
  kind: 'builtin',
  desc: v.description,
  gender: '',
  cats: BUILTIN_CATS[v.id] || ['general'],
  previewUrl: v.previewUrl,
  audioUrl: v.audioUrl,
  referenceText: v.referenceText,
  nativeVoiceId: v.nativeVoiceId,
  featured: v.featured,
  badge: v.badge,
}));

export const BUILTIN_IDS = BUILTIN.map(({ id, name }) => ({ id, name }));
export const FREE_IDS = FREE.map((v) => ({ id: v.id, name: v.id.startsWith('w-') ? `${v.name} (${v.langName})` : v.name }));
/** แปลงยอดที่นับตามชื่อในประวัติ ("f:ชื่อ" / "s:ชื่อ") เป็นยอดตามรหัสเสียง */
export function usesById(byName: Record<string, number>, shared: Array<{ id: string; name: string }>, edits: VoiceEdit[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [key, n] of Object.entries(byName)) {
    const free = key.startsWith('f:');
    const name = key.slice(2);
    const same = (v: { id: string; name: string }) => v.name === name || edits.some((e) => e.id === v.id && e.name === name);
    const id = (free ? FREE.find(same) : BUILTIN.find(same) || shared.find(same))?.id;
    if (id) out[id] = (out[id] || 0) + n;
  }
  return out;
}

/** เสียงของเว็บทั้งหมด ก่อนแอดมินแก้ชื่อหรือซ่อน */
export const ALL_VOICES: VoiceItem[] = [...BUILTIN, ...FREE];
export const ALL_VOICE_COUNT = BUILTIN.length + FREE.length;

export const modelPool = (m: TTSModel): VoicePool => (usesFreePool(m) ? 'free' : 'studio');

export function buildVoices(models: TTSModel[], shared: SharedVoice[], mine: VoiceProfile[], hidden: string[] = [], edits: VoiceEdit[] = []): VoiceItem[] {
  const pools = new Set(models.map(modelPool));
  const studio: VoiceItem[] = [
    ...BUILTIN,
    ...shared.map(
      (v): VoiceItem => ({
        ...THAI,
        id: v.id,
        name: v.name,
        pool: 'studio',
        kind: 'shared',
        desc: v.description,
        gender: '',
        cats: ['general'],
        previewUrl: v.previewUrl || v.audioUrl,
        audioUrl: v.audioUrl,
        referenceText: v.referenceText,
      })
    ),
    ...mine.map(
      (v): VoiceItem => ({
        ...THAI,
        id: v.id,
        name: v.name,
        pool: 'studio',
        kind: 'mine',
        desc: `เสียงของคุณ ${v.durationSec} วินาที`,
        gender: '',
        cats: ['general'],
        previewUrl: v.audioUrl,
        audioUrl: v.audioUrl,
        referenceText: v.referenceText,
      })
    ),
  ];
  const all = [...(pools.has('studio') ? studio : []), ...(pools.has('free') ? FREE : [])];
  const byId = new Map(edits.map((e) => [e.id, e]));
  return all
    .filter((v) => !hidden.includes(v.id))
    .map((v) => {
      const e = byId.get(v.id);
      return e ? { ...v, name: e.name || v.name, desc: e.desc || v.desc, featured: e.crown } : v;
    });
}
