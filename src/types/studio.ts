export type UserRole = 'admin' | 'user';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  tokenBalance: number;
  unlimited: boolean;
  disabled: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface ModelVoice {
  voiceId: string;
  label: string;
}

export interface TTSModel {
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
  updatedAt?: unknown;
}

export type GenerationStatus = 'success' | 'error';

export interface GenerationRecord {
  id: string;
  uid: string;
  userEmail?: string;
  modelId: string;
  modelName: string;
  text: string;
  voice: string;
  isCloned: boolean;
  chars: number;
  cost: number;
  status: GenerationStatus;
  durationMs: number;
  storagePath: string;
  audioUrl?: string;
  error?: string;
  createdAt: unknown;
}

export interface VoiceProfile {
  id: string;
  uid: string;
  name: string;
  referenceText: string;
  storagePath: string;
  audioUrl: string;
  durationSec: number;
  mimeType: string;
  consentConfirmed: boolean;
  createdAt: unknown;
}

/** เสียงในคลังกลางที่แอดมินเพิ่ม ทุกคนเลือกใช้ได้ แต่แก้ไม่ได้ */
export interface SharedVoice {
  id: string;
  name: string;
  description: string;
  referenceText: string;
  storagePath: string;
  audioUrl: string;
  /** เสียงตัวอย่างประมาณ 9 วินาทีที่โคลนจากต้นแบบ (ไม่มี = ใช้ไฟล์ต้นแบบแทน) */
  previewUrl?: string;
  previewPath?: string;
  durationSec: number;
  mimeType: string;
  enabled: boolean;
  order: number;
  createdBy: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface ApiKeyRecord {
  id: string;
  uid: string;
  name: string;
  keyHash: string;
  keyPrefix: string;
  revoked: boolean;
  createdAt: unknown;
}

export interface SystemConfig {
  allowSignups: boolean;
  announcement: string;
  updatedAt?: unknown;
  updatedBy?: string;
}

export type AppPage = 'studio' | 'history' | 'tokens' | 'api' | 'admin';
