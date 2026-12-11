import * as msEdgeModule from 'msedge-tts';
import freeVoices from './freeVoices.json' with { type: 'json' };

/**
 * เครื่องเสียงของ "zgen free" (ฝั่งเซิร์ฟเวอร์เท่านั้น)
 * ใช้บริการอ่านออกเสียงของ Microsoft Edge ผ่านแพ็กเกจ msedge-tts ไม่ต้องใช้ API key
 * ไม่ใช่ API ทางการ: Microsoft อาจปิดหรือบล็อกได้ทุกเมื่อ จึงแยกไฟล์ไว้ให้เปลี่ยนเครื่องเสียงง่าย
 */
// แพ็กเกจเป็น CommonJS: ใน Node ESM ของจริงอยู่ที่ default
const { MsEdgeTTS, OUTPUT_FORMAT } =
  (msEdgeModule as unknown as { default?: typeof msEdgeModule }).default ?? msEdgeModule;

type FreeVoice = { v: string; r: number; p: number; l: string };
const VOICES = freeVoices as Record<string, FreeVoice>;

export function isFreeVoice(id: unknown): id is string {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(VOICES, id);
}

/** ตัดแท็กอารมณ์ แล้วแปลงอักขระพิเศษ กันผู้ใช้แทรกคำสั่ง SSML */
export function prepareFreeText(text: string): string {
  return text
    .replace(/\[[a-z][a-z ,'-]{1,40}\]/gi, ' ')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const signed = (n: number) => (n >= 0 ? `+${n}` : String(n));
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export interface FreeTtsParams {
  voiceId: string;
  text: string;
  /** 0.5–2 */
  speed?: number;
  /** -30 ถึง 30 (Hz) */
  pitch?: number;
}

export async function synthesizeFree({ voiceId, text, speed = 1, pitch = 0 }: FreeTtsParams): Promise<Buffer> {
  const voice = VOICES[voiceId];
  const rate = clamp(Math.round((1 + voice.r / 100) * clamp(speed, 0.5, 2) * 100 - 100), -60, 120);
  const hz = clamp(Math.round(voice.p + clamp(pitch, -30, 30)), -60, 60);
  const input = prepareFreeText(text);

  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 500 * attempt));
    const tts = new MsEdgeTTS({ connectionTimeoutMs: 8000, synthesisTimeoutMs: 12000 });
    try {
      await tts.setMetadata(voice.v, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(input, { rate: `${signed(rate)}%`, pitch: `${signed(hz)}Hz` });
      const chunks: Buffer[] = [];
      for await (const c of audioStream) chunks.push(c as Buffer);
      const audio = Buffer.concat(chunks);
      if (audio.length > 1000) return audio;
      lastError = new Error('empty audio');
    } catch (err) {
      lastError = err;
    } finally {
      tts.close();
    }
  }
  throw lastError;
}

const SAMPLES: Record<string, string> = {
  th: 'สวัสดี นี่คือเสียงตัวอย่างจากซีเจน พร้อมเล่าเรื่องของคุณแล้ว',
  en: 'Hello! This is a sample voice from zee gen, ready to tell your story.',
  zh: '你好，这是一段示例语音。', ja: 'こんにちは。これは音声のサンプルです。', ko: '안녕하세요. 이것은 샘플 음성입니다.',
  vi: 'Xin chào, đây là giọng nói mẫu.', id: 'Halo, ini adalah contoh suara.', ms: 'Helo, ini ialah contoh suara.',
  fr: 'Bonjour, ceci est un exemple de voix.', de: 'Hallo, das ist eine Hörprobe.', es: 'Hola, esta es una voz de muestra.',
  pt: 'Olá, esta é uma voz de exemplo.', it: 'Ciao, questa è una voce di esempio.', ru: 'Здравствуйте, это пример голоса.',
  ar: 'مرحبا، هذه عينة من الصوت.', hi: 'नमस्ते, यह एक नमूना आवाज़ है।', lo: 'ສະບາຍດີ ນີ້ແມ່ນສຽງຕົວຢ່າງ', km: 'សួស្តី នេះជាសំឡេងគំរូ។', my: 'မင်္ဂလာပါ။ ဒါက နမူနာအသံပါ။',
};

const previewCache = new Map<string, Buffer>();

/** เสียงตัวอย่าง: ภาษาที่ไม่มีประโยคเตรียมไว้ให้นับเลข ซึ่งทุกเสียงอ่านเป็นภาษาตัวเองได้ */
export async function freeVoicePreview(voiceId: string): Promise<Buffer> {
  const hit = previewCache.get(voiceId);
  if (hit) return hit;
  const audio = await synthesizeFree({ voiceId, text: SAMPLES[VOICES[voiceId].l] || '1, 2, 3, 4, 5' });
  if (previewCache.size >= 80) previewCache.delete(previewCache.keys().next().value as string);
  previewCache.set(voiceId, audio);
  return audio;
}
