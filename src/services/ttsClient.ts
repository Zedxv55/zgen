import { auth } from '../lib/firebase';
import { base64ToMp3Blob } from '../utils/audioUtils';
import { resolveApiBaseUrl } from '../utils/studioLogic';

// ค่าที่ไม่ใช่ URL เต็ม (เช่น "ai.studio") จะถูกข้าม แล้วใช้ /api ของเว็บตัวเอง
const BASE_URL = resolveApiBaseUrl(import.meta.env.VITE_FUNCTIONS_BASE_URL as string | undefined);

/** ติดลิมิตจำนวนคำขอ ให้รอ retryAfterSec วินาทีแล้วค่อยเจนต่อ */
export class RateLimitError extends Error {
  retryAfterSec: number;
  constructor(message: string, retryAfterSec: number) {
    super(message);
    this.name = 'RateLimitError';
    this.retryAfterSec = retryAfterSec;
  }
}

/** แอดมิน: เข้ารหัส/ถอดรหัสชื่อโมเดลจริงของแต่ละรุ่น */
export async function adminEngines(body: {
  seal?: string;
  open?: Array<{ id: string; value: string }>;
}): Promise<{ sealed?: string; engines?: Record<string, { engine: string; broken: boolean }>; secretSet?: boolean }> {
  const token = await auth.currentUser?.getIdToken();
  const res = await fetch(`${BASE_URL}/api/admin/engines`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `ติดต่อเซิร์ฟเวอร์ไม่สำเร็จ (HTTP ${res.status})`);
  return data;
}

export interface GenerateTTSRequest {
  modelId: string;
  text: string;
  voice?: string;
  referenceAudioBase64?: string;
  referenceText?: string;
  isAdminTest?: boolean;
  speed?: number;
  pitch?: number;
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
      text: payload.text,
      voice: payload.voice,
      referenceAudioBase64: payload.referenceAudioBase64,
      referenceText: payload.referenceText,
      isAdminTest: payload.isAdminTest,
      speed: payload.speed,
      pitch: payload.pitch,
      returnBase64: true,
    }),
  });

  // ถ้าได้หน้าเว็บ (HTML) กลับมาแทน JSON แปลว่าไม่ได้คุยกับเซิร์ฟเวอร์ API ของเรา
  // เช่น VITE_FUNCTIONS_BASE_URL ชี้ผิดที่ หรือเซิร์ฟเวอร์ server.ts ไม่ได้รันอยู่
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    const target = BASE_URL || window.location.origin;
    throw new Error(
      `เรียก API สร้างเสียงไม่สำเร็จ: ${target}/api/generate ส่งหน้าเว็บกลับมาแทนข้อมูล ` +
        `(HTTP ${response.status}${response.redirected ? ', ถูก redirect' : ''}). ` +
        (BASE_URL
          ? 'ค่า VITE_FUNCTIONS_BASE_URL น่าจะผิด ให้ลบค่านี้ทิ้ง (เว้นว่าง) แล้วรันใหม่'
          : 'เซิร์ฟเวอร์ API (server.ts) อาจไม่ได้รันอยู่ ลองรีสตาร์ตแอป')
    );
  }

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
