import type { TTSModel } from '../types/studio';

export const ADMIN_EMAILS = ['zbcd1053@gmail.com', 'zeetosit@gmail.com'] as const;

export const MIN_AUDIO_BYTES = 5 * 1024; // 5KB threshold for valid MP3
export const MAX_RETRIES = 4;
export const RETRY_DELAY_MS = 3000;
export const RATE_LIMIT_PER_MIN = 10;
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
    voices: [],
    maxChars: 2000,
    costPerChar: 0,
    order: 2,
    note: 'ตอบสนองรวดเร็ว เหมาะกับบทพูดและคอนเทนต์สั้น',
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
    note: 'รองรับการใส่อารมณ์และโคลนเสียงธรรมชาติ',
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
  response_format: 'mp3';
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
}): OpenRouterSpeechBody {
  const body: OpenRouterSpeechBody = {
    model: params.openrouterModelId,
    input: params.text,
    response_format: 'mp3',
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

export function shouldRetryOpenRouterResponse(status: number, byteLength: number): boolean {
  if (status >= 500 && status <= 599) return true;
  if (status >= 200 && status < 300 && byteLength < MIN_AUDIO_BYTES) return true;
  return false;
}

export function translateOpenRouterErrorToThai(status: number, rawMessage?: string): string {
  if (status === 401 || status === 403) {
    return 'API Key ของ OpenRouter ไม่ถูกต้องหรือไม่มีสิทธิ์ใช้งาน กรุณาติดต่อผู้ดูแลระบบ';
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
    return 'โมเดลเสียงส่งไฟล์เสียงที่ว่างเปล่าหรือไม่สมบูรณ์กลับมา กรุณาลองใหม่อีกครั้งหรือลองเปลี่ยนโมเดล';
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
