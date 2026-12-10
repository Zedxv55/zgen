import { auth } from '../lib/firebase';
import { base64ToMp3Blob } from '../utils/audioUtils';

const BASE_URL = (import.meta.env.VITE_FUNCTIONS_BASE_URL as string | undefined)?.replace(/\/$/, '') || '';

/** ติดลิมิตจำนวนคำขอ ให้รอ retryAfterSec วินาทีแล้วค่อยเจนต่อ */
export class RateLimitError extends Error {
  retryAfterSec: number;
  constructor(message: string, retryAfterSec: number) {
    super(message);
    this.name = 'RateLimitError';
    this.retryAfterSec = retryAfterSec;
  }
}

export interface GenerateTTSRequest {
  modelId: string;
  openrouterModelId: string;
  text: string;
  voice?: string;
  referenceAudioBase64?: string;
  referenceText?: string;
  isAdminTest?: boolean;
}

export interface GenerateTTSResponse {
  id: string;
  audioBlob: Blob;
  audioObjectUrl: string;
  chars: number;
  cost: number;
  durationMs: number;
}

export async function requestSpeechGeneration(
  payload: GenerateTTSRequest
): Promise<GenerateTTSResponse> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('กรุณาเข้าสู่ระบบก่อนสร้างเสียง');
  }

  const idToken = await currentUser.getIdToken();
  const response = await fetch(`${BASE_URL}/api/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      modelId: payload.modelId,
      model: payload.openrouterModelId,
      text: payload.text,
      voice: payload.voice,
      referenceAudioBase64: payload.referenceAudioBase64,
      referenceText: payload.referenceText,
      isAdminTest: payload.isAdminTest,
      returnBase64: true,
    }),
  });

  const data = await response.json().catch(() => ({}));

  if (response.status === 429) {
    const retryAfterSec = Math.max(
      1,
      Number(data.retryAfterSec) || Number(response.headers.get('Retry-After')) || 60
    );
    throw new RateLimitError(
      data.error || `ติดลิมิตการใช้งาน กรุณารออีก ${retryAfterSec} วินาที แล้วค่อยเจนต่อ`,
      retryAfterSec
    );
  }

  if (!response.ok) {
    throw new Error(data.error || `เกิดข้อผิดพลาดในการสร้างเสียง (HTTP ${response.status})`);
  }

  let audioBlob: Blob;
  if (typeof data.audioBase64 === 'string' && data.audioBase64.length > 0) {
    audioBlob = base64ToMp3Blob(data.audioBase64, typeof data.mimeType === 'string' ? data.mimeType : 'audio/mpeg');
  } else if (typeof data.audioUrl === 'string' && data.audioUrl.length > 0) {
    const audioRes = await fetch(data.audioUrl);
    audioBlob = await audioRes.blob();
  } else {
    throw new Error('ไม่ได้รับข้อมูลไฟล์เสียงจากเซิร์ฟเวอร์');
  }

  const audioObjectUrl = URL.createObjectURL(audioBlob);

  return {
    id: String(data.id || `gen_${Date.now()}`),
    audioBlob,
    audioObjectUrl,
    chars: Number(data.chars || payload.text.length),
    cost: Number(data.cost || 0),
    durationMs: Number(data.durationMs || 0),
  };
}
