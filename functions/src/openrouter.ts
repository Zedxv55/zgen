import { toSpeakableText } from './types';

const OPENROUTER_SPEECH_URL = 'https://openrouter.ai/api/v1/audio/speech';
const MIN_AUDIO_BYTES = 5 * 1024;
const MAX_RETRIES = 4;
const RETRY_DELAY_MS = 3000;

class NonRetryableError extends Error {}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface OpenRouterTTSInput {
  apiKey: string;
  openrouterModelId: string;
  text: string;
  voice?: string;
  referenceAudioBase64?: string;
  referenceText?: string;
}

// จำว่าโมเดลไหนส่งได้แค่ PCM (เช่น HeyGen)
const pcmOnlyModels = new Set<string>();

function needsPcmFallback(status: number, errorText: string): boolean {
  return status === 400 && /response_format/i.test(errorText) && /pcm/i.test(errorText);
}

/** ห่อ PCM 16-bit ให้เป็น WAV (rate/channels อ่านจาก Content-Type) */
function pcmToWav(pcm: Buffer, contentType: string): Buffer {
  const rate = Number(/rate=(\d+)/i.exec(contentType)?.[1]) || 44100;
  const channels = Number(/channels=(\d+)/i.exec(contentType)?.[1]) || 1;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * channels * 2, 28);
  header.writeUInt16LE(channels * 2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

export function buildSpeechPayload(input: OpenRouterTTSInput, responseFormat: 'mp3' | 'pcm' = 'mp3') {
  const payload: Record<string, unknown> = {
    model: input.openrouterModelId,
    input: input.text,
    response_format: responseFormat,
  };

  if (input.referenceAudioBase64 && input.referenceAudioBase64.trim().length > 0) {
    const refs: Array<Record<string, unknown>> = [
      {
        type: 'input_audio',
        input_audio: { data: input.referenceAudioBase64.trim() },
      },
    ];
    if (input.referenceText && input.referenceText.trim().length > 0) {
      refs.push({ type: 'text', text: input.referenceText.trim() });
    }
    payload.input_references = refs;
    // Omit voice when cloning with input_references
  } else if (input.voice && input.voice.trim().length > 0 && input.voice !== 'default') {
    payload.voice = input.voice.trim();
  }

  return payload;
}

export function translateErrorToThai(status: number, raw?: string): string {
  if (status === 401 || status === 403) {
    let reason = '';
    try {
      reason = String(JSON.parse(raw || '{}')?.error?.message || '');
    } catch {
      reason = (raw || '').slice(0, 200);
    }
    return `OpenRouter ไม่ยอมรับ API Key ที่ตั้งไว้${reason ? ` (เหตุผลจาก OpenRouter: ${reason})` : ''}`;
  }
  if (status === 429) {
    return 'ระบบ OpenRouter มีผู้ใช้งานหนาแน่นชั่วคราว กรุณารอสักครู่แล้วลองใหม่';
  }
  if (status === 400) {
    return `คำขอไม่ถูกต้อง (${raw || 'กรุณาตรวจสอบข้อความหรือไฟล์เสียงต้นแบบ'})`;
  }
  if (status >= 500) {
    return 'เซิร์ฟเวอร์โมเดลเสียงขัดข้องชั่วคราว (5xx) ระบบลองใหม่อัตโนมัติครบ 4 ครั้งแล้วแต่ยังไม่สำเร็จ กรุณาลองอีกครั้งภายหลัง';
  }
  if (status === 200) {
    return 'โมเดลส่งเสียงว่างกลับมา: ถ้าใช้ภาษาไทยกับ Fish Audio S2.1 Pro (ฟรี) ต้องเลือกเสียงจากคลังหรือเสียงของฉันก่อน หรือลองเปลี่ยนโมเดล';
  }
  return `เกิดข้อผิดพลาดในการสร้างเสียง (รหัส ${status})`;
}

export async function generateSpeechWithRetry(
  input: OpenRouterTTSInput
): Promise<{ buffer: Buffer; attempts: number; mimeType: string }> {
  // ชื่อเว็บ zgen ให้อ่านว่า "ซีเจน" ทุกโมเดล
  input = { ...input, text: toSpeakableText(input.text) };
  let responseFormat: 'mp3' | 'pcm' = pcmOnlyModels.has(input.openrouterModelId) ? 'pcm' : 'mp3';
  let payload = buildSpeechPayload(input, responseFormat);
  let lastStatus = 500;
  let lastRaw = '';

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const response = await fetch(OPENROUTER_SPEECH_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${input.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      lastStatus = response.status;

      if (!response.ok) {
        lastRaw = await response.text().catch(() => '');
        if (responseFormat === 'mp3' && needsPcmFallback(response.status, lastRaw)) {
          pcmOnlyModels.add(input.openrouterModelId);
          responseFormat = 'pcm';
          payload = buildSpeechPayload(input, responseFormat);
          attempt--;
          continue;
        }
        if (response.status >= 500 && attempt < MAX_RETRIES) {
          await sleep(RETRY_DELAY_MS);
          continue;
        }
        throw new NonRetryableError(translateErrorToThai(response.status, lastRaw));
      }

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      if (buffer.byteLength < MIN_AUDIO_BYTES) {
        if (attempt < MAX_RETRIES) {
          await sleep(RETRY_DELAY_MS);
          continue;
        }
        throw new Error(translateErrorToThai(200));
      }

      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('pcm') || responseFormat === 'pcm') {
        return { buffer: pcmToWav(buffer, contentType), attempts: attempt, mimeType: 'audio/wav' };
      }
      return { buffer, attempts: attempt, mimeType: 'audio/mpeg' };
    } catch (err) {
      if (err instanceof NonRetryableError) throw err;
      if (attempt < MAX_RETRIES) {
        await sleep(RETRY_DELAY_MS);
        continue;
      }
      if (err instanceof Error) throw err;
      throw new Error(translateErrorToThai(lastStatus, lastRaw));
    }
  }

  throw new Error(translateErrorToThai(lastStatus, lastRaw));
}
