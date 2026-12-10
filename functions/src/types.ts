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
  'ยินดีต้อนรับสู่ zgen วันนี้เราจะพาไปฟังเรื่องราวที่น่าสนใจ ทั้งวิทยาศาสตร์ ประวัติศาสตร์ ' +
  'และเรื่องใกล้ตัวในชีวิตประจำวัน ลองฟังให้จบ แล้วคุณจะพบว่าโลกใบนี้ยังมีเรื่องน่าทึ่งรออยู่อีกมากมาย';

export const BUILTIN_VOICES: Array<{ id: string; name: string; description: string; nativeVoiceId: string; file?: string; referenceText?: string }> = [
  { id: 'builtin-liam', name: 'Liam', description: 'เสียงหลักของ zgen', nativeVoiceId: '', file: 'liam', referenceText: '' },
  { id: 'builtin-sabrina', name: 'Sabrina', description: 'โทนสูง', nativeVoiceId: 'sabrina' },
  { id: 'builtin-cecily', name: 'Cecily', description: 'โทนกลาง', nativeVoiceId: 'cecily' },
  { id: 'builtin-nadine', name: 'Nadine', description: 'โทนกลาง', nativeVoiceId: 'nadine' },
  { id: 'builtin-bram', name: 'Bram', description: 'โทนทุ้ม', nativeVoiceId: 'bram' },
  { id: 'builtin-hugh', name: 'Hugh', description: 'โทนทุ้มต่ำ', nativeVoiceId: 'hugh' },
  { id: 'builtin-lucian', name: 'Lucian', description: 'โทนทุ้มลึก', nativeVoiceId: 'lucian' },
];
