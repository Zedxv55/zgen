import type { TTSModel } from '../types/studio';

export const ADMIN_EMAILS = ['zbcd1053@gmail.com', 'zeetosit@gmail.com'] as const;

export const MIN_AUDIO_BYTES = 5 * 1024; // 5KB threshold for valid MP3
export const MAX_RETRIES = 4;
export const RETRY_DELAY_MS = 3000;
export const RATE_LIMIT_PER_MIN = 10;

/**
 * อ่าน VITE_FUNCTIONS_BASE_URL อย่างปลอดภัย: ใช้ได้เฉพาะ URL เต็มที่ขึ้นต้นด้วย http(s)://
 * ค่าอื่น (เช่น "ai.studio" ที่ AI Studio ใส่มาเอง) ไม่ใช้ แล้วเรียก /api ของเว็บตัวเองแทน
 */
export function resolveApiBaseUrl(raw: string | undefined | null): string {
  const value = (raw || '').trim().replace(/\/+$/, '');
  return /^https?:\/\/[^/\s]+/i.test(value) ? value : '';
}
/** ลิมิตรวมทั้งเว็บ (ทุกคน + AI ที่เรียกผ่าน API รวมกัน) ต่อนาที กันโควตาโมเดลฟรีหมด */
export const GLOBAL_RATE_LIMIT_PER_MIN = 10;

export function rateLimitMessageThai(scope: 'user' | 'global', retryAfterSec: number): string {
  return scope === 'global'
    ? `ติดลิมิต: ตอนนี้มีการเจนเสียงพร้อมกันครบ ${GLOBAL_RATE_LIMIT_PER_MIN} ครั้งในนาทีนี้แล้ว กรุณารออีก ${retryAfterSec} วินาที แล้วค่อยเจนต่อ`
    : `ติดลิมิต: คุณเจนครบ ${RATE_LIMIT_PER_MIN} ครั้งในนาทีนี้แล้ว กรุณารออีก ${retryAfterSec} วินาที แล้วค่อยเจนต่อ`;
}
export const CLONE_MIN_SEC = 10;
export const CLONE_MAX_SEC = 60;

export const EMOTION_TAGS = [
  { tag: '[excited]', label: 'ตื่นเต้น' },
  { tag: '[sad]', label: 'เศร้า' },
  { tag: '[whisper]', label: 'กระซิบ' },
  { tag: '[happy]', label: 'มีความสุข' },
  { tag: '[angry]', label: 'โกรธ' },
  { tag: '[laughing]', label: 'หัวเราะ' },
  { tag: '[sigh]', label: 'ถอนหายใจ' },
] as const;

/** เสียงสำเร็จรูป 24 เสียงของ HeyGen Voice (ใช้ผ่านพารามิเตอร์ voice) */
export const HEYGEN_VOICES = [
  { voiceId: 'nadine', label: 'Nadine' },
  { voiceId: 'tabitha', label: 'Tabitha' },
  { voiceId: 'bram', label: 'Bram' },
  { voiceId: 'gareth', label: 'Gareth' },
  { voiceId: 'noelle', label: 'Noelle' },
  { voiceId: 'meredith', label: 'Meredith' },
  { voiceId: 'sabrina', label: 'Sabrina' },
  { voiceId: 'lucian', label: 'Lucian' },
  { voiceId: 'weston', label: 'Weston' },
  { voiceId: 'vincent', label: 'Vincent' },
  { voiceId: 'soren', label: 'Soren' },
  { voiceId: 'elowen', label: 'Elowen' },
  { voiceId: 'jocelyn', label: 'Jocelyn' },
  { voiceId: 'marielle', label: 'Marielle' },
  { voiceId: 'corinne', label: 'Corinne' },
  { voiceId: 'kieran', label: 'Kieran' },
  { voiceId: 'hugh', label: 'Hugh' },
  { voiceId: 'ewan', label: 'Ewan' },
  { voiceId: 'jonah', label: 'Jonah' },
  { voiceId: 'iona', label: 'Iona' },
  { voiceId: 'cecily', label: 'Cecily' },
  { voiceId: 'simon', label: 'Simon' },
  { voiceId: 'felicity', label: 'Felicity' },
  { voiceId: 'rory', label: 'Rory' },
];

/** เพิ่มเลขนี้เมื่อเปลี่ยนไฟล์ใน public/voices/ เพื่อไม่ให้เบราว์เซอร์ใช้ไฟล์เก่าที่แคชไว้ */
const VOICE_FILES_VERSION = 2;

/** ชื่อเว็บอ่านว่า "ซีเจน" (zee gen) */
export const BRAND_SPOKEN = 'ซีเจน';

/** แปลงคำว่า zgen ในข้อความให้เป็นคำอ่าน "ซีเจน" ก่อนส่งให้โมเดลเสียง ทุกโมเดลจะได้อ่านเหมือนกัน */
export function toSpeakableText(text: string): string {
  return text.replace(/\bz[\s-]?gen\b/gi, BRAND_SPOKEN);
}

/**
 * ข้อความเสียงตัวอย่าง (ประมาณ 9 วินาที) ที่ทุกเสียงในคลังพูด
 * ไฟล์ public/voices/*.mp3 พูดประโยคนี้ และใช้เป็นคำถอดเสียงตอนโคลนด้วย
 */
export const BUILTIN_VOICE_SCRIPT =
  'ยินดีต้อนรับสู่ ซีเจน เว็บสร้างเสียงพูดด้วย AI แค่พิมพ์ข้อความ เลือกเสียงที่ชอบ ' +
  'แล้วกดสร้างเสียง ก็ฟังได้ทันที ง่ายและรวดเร็ว';

export interface BuiltinVoice {
  id: string;
  name: string;
  description: string;
  /** ไฟล์เสียงต้นแบบที่ส่งให้โมเดลโคลน */
  audioUrl: string;
  /** เสียงตัวอย่างสั้นๆ ที่ให้ผู้ใช้กดฟัง (ไม่ใช่ไฟล์ต้นฉบับ) */
  previewUrl: string;
  referenceText: string;
  /** ถ้าโมเดลมีเสียงชื่อนี้ในตัว (เช่น HeyGen) จะใช้เสียงนั้นตรงๆ แทนการโคลน (ว่าง = โคลนจากไฟล์เสมอ) */
  nativeVoiceId: string;
  /** เสียงพิเศษของ zgen: แสดงมงกุฎและอยู่บนสุด (ตัวแรกในรายการถูกเลือกไว้ตั้งแต่แรก) */
  featured?: boolean;
  /** ป้ายข้างชื่อ เช่น "เสียงหลัก" */
  badge?: string;
}

/**
 * เสียงเริ่มต้นของ zgen (ไฟล์อยู่ใน public/voices/ สร้างจาก HeyGen Voice)
 * ใช้ได้ทุกโมเดล: HeyGen ใช้เสียงในตัว ส่วน Fish Audio โคลนจากไฟล์ จึงได้น้ำเสียงเดิมทุกครั้ง
 * คำอธิบายโทนเสียงวัดจากระดับเสียง (pitch) ของไฟล์
 */
export const BUILTIN_VOICES: BuiltinVoice[] = [
  // เสียงหลัก: เสียงของเจ้าของเว็บ
  // liam-ref.mp3 = เสียงต้นแบบสำหรับโคลน (ไม่แสดงในหน้าเว็บ), liam.mp3 = เสียงตัวอย่างที่โคลนแล้ว
  {
    id: 'builtin-liam',
    name: 'Liam',
    description: 'เสียงหลักของ zgen',
    nativeVoiceId: '',
    featured: true,
    badge: 'เสียงหลัก',
    audioUrl: `/voices/liam-ref.mp3?v=${VOICE_FILES_VERSION}`,
    previewUrl: `/voices/liam.mp3?v=${VOICE_FILES_VERSION}`,
    referenceText: '',
  },
  // เสียงเล่าเรื่อง: เสียงของเจ้าของเว็บอีกชุด (atlas-ref.mp3 = ต้นแบบ, atlas.mp3 = เสียงตัวอย่าง)
  {
    id: 'builtin-atlas',
    name: 'Atlas',
    description: 'เหมาะกับการเล่าเรื่อง',
    nativeVoiceId: '',
    featured: true,
    badge: 'เสียงเล่าเรื่อง',
    audioUrl: `/voices/atlas-ref.mp3?v=${VOICE_FILES_VERSION}`,
    previewUrl: `/voices/atlas.mp3?v=${VOICE_FILES_VERSION}`,
    referenceText: '',
  },
  // เสียงเล่าเรื่องชุดที่สอง: เสียงของเจ้าของเว็บ (saga-ref.mp3 = ต้นแบบ, saga.mp3 = เสียงตัวอย่าง)
  {
    id: 'builtin-saga',
    name: 'Saga',
    description: 'เล่าเรื่อง โทนสูงกว่า Atlas',
    nativeVoiceId: '',
    featured: true,
    badge: 'เสียงเล่าเรื่อง',
    audioUrl: `/voices/saga-ref.mp3?v=${VOICE_FILES_VERSION}`,
    previewUrl: `/voices/saga.mp3?v=${VOICE_FILES_VERSION}`,
    referenceText: '',
  },
  ...[
  { id: 'builtin-sabrina', name: 'Sabrina', description: 'โทนสูง', nativeVoiceId: 'sabrina' },
  { id: 'builtin-cecily', name: 'Cecily', description: 'โทนกลาง', nativeVoiceId: 'cecily' },
  { id: 'builtin-nadine', name: 'Nadine', description: 'โทนกลาง', nativeVoiceId: 'nadine' },
  { id: 'builtin-bram', name: 'Bram', description: 'โทนทุ้ม', nativeVoiceId: 'bram' },
  { id: 'builtin-hugh', name: 'Hugh', description: 'โทนทุ้มต่ำ', nativeVoiceId: 'hugh' },
  { id: 'builtin-lucian', name: 'Lucian', description: 'โทนทุ้มลึก', nativeVoiceId: 'lucian' },
].map((v) => ({
    ...v,
    audioUrl: `/voices/${v.nativeVoiceId}.mp3?v=${VOICE_FILES_VERSION}`,
    previewUrl: `/voices/${v.nativeVoiceId}.mp3?v=${VOICE_FILES_VERSION}`,
    referenceText: BUILTIN_VOICE_SCRIPT,
  })),
];

/** โมเดลที่พูดภาษาไทยได้เฉพาะเมื่อมีเสียงต้นแบบ (ไม่ได้เลือกเสียง = ส่งเสียงว่างกลับมา) */
export function modelNeedsReference(openrouterModelId: string | undefined): boolean {
  return /s2\.1-pro-free/i.test(openrouterModelId || '');
}

/** หมายเหตุโมเดลรุ่นเก่าที่ AI Studio สร้างไว้ -> หมายเหตุใหม่ (อัปเดตอัตโนมัติตอนแอดมินเข้าเว็บ) */
export const LEGACY_MODEL_NOTES: Record<string, string> = {
  'ตอบสนองรวดเร็ว เหมาะกับบทพูดและคอนเทนต์สั้น': 'เร็ว มีเสียงในตัว 24 เสียง ได้ไฟล์ WAV',
  'รองรับการใส่อารมณ์และโคลนเสียงธรรมชาติ': 'ภาษาไทยต้องเลือกเสียงจากคลัง (ระบบเลือกเสียงแรกให้อัตโนมัติ)',
};

export const DEFAULT_MODELS: Omit<TTSModel, 'updatedAt'>[] = [
  {
    id: 'fish-audio-s3-pro',
    displayName: 'Fish Audio S3 Pro (ฟรี)',
    openrouterModelId: 'fish-audio/s3-pro:free',
    enabled: true,
    isDefault: true,
    supportsCloning: true,
    voices: [],
    maxChars: 2000,
    costPerChar: 0,
    order: 1,
    note: 'โมเดลคุณภาพสูงสำหรับภาษาไทยและโคลนเสียง (แนะนำ)',
  },
  {
    id: 'heygen-voice-1-turbo',
    displayName: 'HeyGen Voice Turbo (ฟรี)',
    openrouterModelId: 'heygen/heygen-voice-1-turbo:free',
    enabled: true,
    isDefault: false,
    supportsCloning: true,
    voices: HEYGEN_VOICES,
    maxChars: 2000,
    costPerChar: 0,
    order: 2,
    note: 'เร็ว มีเสียงในตัว 24 เสียง ได้ไฟล์ WAV',
  },
  {
    id: 'fish-audio-s2-1-pro',
    displayName: 'Fish Audio S2.1 Pro (ฟรี)',
    openrouterModelId: 'fish-audio/s2.1-pro-free:free',
    enabled: true,
    isDefault: false,
    supportsCloning: true,
    voices: [],
    maxChars: 2000,
    costPerChar: 0,
    order: 3,
    note: 'ภาษาไทยต้องเลือกเสียงจากคลัง (ระบบเลือกเสียงแรกให้อัตโนมัติ)',
  },
];

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return (ADMIN_EMAILS as readonly string[]).includes(normalized);
}

export function countChars(text: string): number {
  return Array.from(text).length;
}

export function calculateGenerationCost(chars: number, costPerChar: number, unlimited: boolean): number {
  if (unlimited || costPerChar <= 0 || chars <= 0) return 0;
  return Math.ceil(chars * costPerChar);
}

export function canAffordGeneration(params: {
  unlimited: boolean;
  tokenBalance: number;
  chars: number;
  costPerChar: number;
}): { allowed: boolean; requiredCost: number; reason?: string } {
  const requiredCost = calculateGenerationCost(params.chars, params.costPerChar, params.unlimited);
  if (params.unlimited) {
    return { allowed: true, requiredCost: 0 };
  }
  if (params.tokenBalance < requiredCost) {
    return {
      allowed: false,
      requiredCost,
      reason: `โทเค็นไม่เพียงพอ (ต้องใช้ ${requiredCost.toLocaleString()} โทเค็น แต่คงเหลือ ${params.tokenBalance.toLocaleString()})`,
    };
  }
  return { allowed: true, requiredCost };
}

export interface OpenRouterSpeechBody {
  model: string;
  input: string;
  response_format: 'mp3' | 'pcm';
  voice?: string;
  input_references?: Array<
    | { type: 'input_audio'; input_audio: { data: string } }
    | { type: 'text'; text: string }
  >;
}

export function buildOpenRouterSpeechBody(params: {
  openrouterModelId: string;
  text: string;
  voice?: string;
  referenceAudioDataUrl?: string;
  referenceText?: string;
  responseFormat?: 'mp3' | 'pcm';
}): OpenRouterSpeechBody {
  const body: OpenRouterSpeechBody = {
    model: params.openrouterModelId,
    input: params.text,
    response_format: params.responseFormat || 'mp3',
  };

  if (params.referenceAudioDataUrl && params.referenceAudioDataUrl.trim().length > 0) {
    const refs: OpenRouterSpeechBody['input_references'] = [
      {
        type: 'input_audio',
        input_audio: { data: params.referenceAudioDataUrl.trim() },
      },
    ];
    if (params.referenceText && params.referenceText.trim().length > 0) {
      refs.push({
        type: 'text',
        text: params.referenceText.trim(),
      });
    }
    body.input_references = refs;
    // Note: Do NOT send "voice" when input_references is provided
  } else if (params.voice && params.voice.trim().length > 0 && params.voice !== 'default') {
    body.voice = params.voice.trim();
  }

  return body;
}

/**
 * บางโมเดล (เช่น HeyGen) ส่งได้แค่ PCM ดิบ: ถ้า OpenRouter ตอบ 400 ว่าไม่รองรับ mp3
 * ให้ส่งใหม่เป็น pcm แล้วค่อยห่อเป็น WAV
 */
export function needsPcmFallback(status: number, errorText: string): boolean {
  return status === 400 && /response_format/i.test(errorText) && /pcm/i.test(errorText);
}

/** อ่าน rate/channels จาก Content-Type เช่น "audio/pcm;rate=44100;channels=1" */
export function parsePcmContentType(contentType: string | null | undefined): { rate: number; channels: number } {
  const ct = contentType || '';
  const rate = Number(/rate=(\d+)/i.exec(ct)?.[1]) || 44100;
  const channels = Number(/channels=(\d+)/i.exec(ct)?.[1]) || 1;
  return { rate, channels };
}

/** ห่อ PCM 16-bit little-endian ให้เป็นไฟล์ WAV ที่เล่นได้ทุกเบราว์เซอร์ */
export function pcmToWav(pcm: Uint8Array, rate: number, channels: number): Uint8Array {
  const header = new ArrayBuffer(44);
  const v = new DataView(header);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) v.setUint8(offset + i, str.charCodeAt(i));
  };
  const byteRate = rate * channels * 2;
  writeStr(0, 'RIFF');
  v.setUint32(4, 36 + pcm.byteLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, channels, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, byteRate, true);
  v.setUint16(32, channels * 2, true);
  v.setUint16(34, 16, true);
  writeStr(36, 'data');
  v.setUint32(40, pcm.byteLength, true);
  const out = new Uint8Array(44 + pcm.byteLength);
  out.set(new Uint8Array(header), 0);
  out.set(pcm, 44);
  return out;
}

export function shouldRetryOpenRouterResponse(status: number, byteLength: number): boolean {
  if (status >= 500 && status <= 599) return true;
  if (status >= 200 && status < 300 && byteLength < MIN_AUDIO_BYTES) return true;
  return false;
}

/** ดึงข้อความ error จาก JSON ของ OpenRouter เช่น {"error":{"message":"User not found."}} */
export function extractOpenRouterMessage(raw?: string): string {
  if (!raw) return '';
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } };
    return String(parsed?.error?.message || '').slice(0, 200);
  } catch {
    return raw.slice(0, 200);
  }
}

/** ตัดช่องว่างและเครื่องหมายคำพูดที่เผลอใส่มากับคีย์ใน Secrets */
export function cleanApiKey(raw: string | undefined | null): string {
  return (raw || '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .trim()
    .replace(/^bearer\s+/i, '')
    .trim()
    // โปรแกรมจดโน้ต/มือถือมักเปลี่ยน "sk-or-" ตัวแรกเป็นตัวใหญ่ ("Sk-or-") ซึ่ง OpenRouter ไม่รับ
    .replace(/^sk-or-/i, 'sk-or-');
}

export function translateOpenRouterErrorToThai(status: number, rawMessage?: string): string {
  if (status === 401 || status === 403) {
    const reason = extractOpenRouterMessage(rawMessage);
    return (
      'OpenRouter ไม่ยอมรับ API Key ที่ตั้งไว้' +
      (reason ? ` (เหตุผลจาก OpenRouter: ${reason})` : '') +
      ' แอดมินตรวจคีย์ได้ที่หน้าแอดมิน → ตั้งค่าระบบ → ตรวจสอบคีย์ OpenRouter'
    );
  }
  if (status === 429) {
    return 'ระบบ OpenRouter มีผู้ใช้งานหนาแน่นชั่วคราว กรุณารอสักครู่แล้วลองใหม่อีกครั้ง';
  }
  if (status === 400) {
    return `ข้อมูลคำขอไม่ถูกต้อง (${rawMessage || 'กรุณาตรวจสอบข้อความหรือไฟล์เสียงต้นแบบ'})`;
  }
  if (status >= 500) {
    return 'เซิร์ฟเวอร์โมเดลเสียงขัดข้องชั่วคราว (5xx) ระบบลองใหม่ให้อัตโนมัติแล้วแต่ยังไม่สำเร็จ กรุณาลองอีกครั้งภายหลัง';
  }
  if (status === 200) {
    return 'โมเดลส่งเสียงว่างกลับมา: ถ้าใช้ภาษาไทยกับ Fish Audio S2.1 Pro (ฟรี) ต้องเลือกเสียงจากคลังหรือเสียงของฉันก่อน หรือลองเปลี่ยนโมเดล';
  }
  return `เกิดข้อผิดพลาดในการสร้างเสียง (รหัส ${status})${rawMessage ? `: ${rawMessage}` : ''}`;
}

export function validateCloneAudioDuration(durationSec: number): { valid: boolean; error?: string } {
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    return { valid: false, error: 'ไม่สามารถอ่านความยาวของไฟล์เสียงได้' };
  }
  if (durationSec < CLONE_MIN_SEC) {
    return { valid: false, error: `ไฟล์เสียงสั้นเกินไป (${durationSec.toFixed(1)} วินาที) ต้องมีความยาวอย่างน้อย ${CLONE_MIN_SEC} วินาที` };
  }
  if (durationSec > CLONE_MAX_SEC) {
    return { valid: false, error: `ไฟล์เสียงยาวเกินไป (${durationSec.toFixed(1)} วินาที) ต้องมีความยาวไม่เกิน ${CLONE_MAX_SEC} วินาที` };
  }
  return { valid: true };
}

export function maskApiKey(rawKey: string): string {
  if (rawKey.length <= 14) return `${rawKey.slice(0, 6)}...`;
  return `${rawKey.slice(0, 10)}...${rawKey.slice(-4)}`;
}

export function checkSlidingWindowRateLimit(
  timestamps: number[],
  nowMs: number,
  limit = RATE_LIMIT_PER_MIN,
  windowMs = 60_000
): { allowed: boolean; updatedTimestamps: number[]; retryAfterSec: number } {
  const cutoff = nowMs - windowMs;
  const recent = timestamps.filter((ts) => ts > cutoff);
  if (recent.length >= limit) {
    const oldest = recent[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
    return { allowed: false, updatedTimestamps: recent, retryAfterSec };
  }
  return { allowed: true, updatedTimestamps: [...recent, nowMs], retryAfterSec: 0 };
}

export function generateSafeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const time = Date.now().toString(36);
  return `${prefix}_${time}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '');
}
