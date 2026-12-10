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
