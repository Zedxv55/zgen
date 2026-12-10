export interface ModelVoice {
  voiceId: string;
  label: string;
}

export interface TTSModelDoc {
  id: string;
  displayName: string;
  openrouterModelId: string;
  enabled: boolean;
  isDefault: boolean;
  supportsCloning: boolean;
  voices: ModelVoice[];
  maxChars: number;
  costPerChar: number;
  order: number;
  note: string;
}

export interface UserDoc {
  uid: string;
  email: string;
  displayName: string;
  role: 'admin' | 'user';
  tokenBalance: number;
  unlimited: boolean;
  disabled: boolean;
}

export const ADMIN_EMAILS = ['zbcd1053@gmail.com', 'zeetosit@gmail.com'];

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

/** เสียงเริ่มต้นของ zgen (ไฟล์อยู่ที่ /voices/<nativeVoiceId>.mp3 บน Hosting) ต้องตรงกับ src/utils/studioLogic.ts */
export const BUILTIN_VOICE_SCRIPT =
  'ยินดีต้อนรับสู่ ซีเจน เว็บสร้างเสียงพูดด้วย AI แค่พิมพ์ข้อความ เลือกเสียงที่ชอบ ' +
  'แล้วกดสร้างเสียง ก็ฟังได้ทันที ง่ายและรวดเร็ว';

export const BUILTIN_VOICES: Array<{ id: string; name: string; description: string; nativeVoiceId: string; file?: string; referenceText?: string }> = [
  { id: 'builtin-liam', name: 'Liam', description: 'เสียงหลักของ zgen', nativeVoiceId: '', file: 'liam-ref', referenceText: '' },
  { id: 'builtin-atlas', name: 'Atlas', description: 'เสียงเล่าเรื่อง', nativeVoiceId: '', file: 'atlas-ref', referenceText: '' },
  { id: 'builtin-saga', name: 'Saga', description: 'เล่าเรื่อง โทนสูงกว่า Atlas', nativeVoiceId: '', file: 'saga-ref', referenceText: '' },
  { id: 'builtin-sabrina', name: 'Sabrina', description: 'โทนสูง', nativeVoiceId: 'sabrina' },
  { id: 'builtin-cecily', name: 'Cecily', description: 'โทนกลาง', nativeVoiceId: 'cecily' },
  { id: 'builtin-nadine', name: 'Nadine', description: 'โทนกลาง', nativeVoiceId: 'nadine' },
  { id: 'builtin-bram', name: 'Bram', description: 'โทนทุ้ม', nativeVoiceId: 'bram' },
  { id: 'builtin-hugh', name: 'Hugh', description: 'โทนทุ้มต่ำ', nativeVoiceId: 'hugh' },
  { id: 'builtin-lucian', name: 'Lucian', description: 'โทนทุ้มลึก', nativeVoiceId: 'lucian' },
];

/** แปลงคำว่า zgen ให้อ่านว่า "ซีเจน" ก่อนส่งให้โมเดลเสียง (ต้องตรงกับ src/utils/studioLogic.ts) */
export function toSpeakableText(text: string): string {
  return text.replace(/\bz[\s-]?gen\b/gi, 'ซีเจน');
}
