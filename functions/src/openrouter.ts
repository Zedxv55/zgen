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

export function buildSpeechPayload(input: OpenRouterTTSInput) {
  const payload: Record<string, unknown> = {
    model: input.openrouterModelId,
    input: input.text,
    response_format: 'mp3',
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
    return 'API Key ของ OpenRouter ไม่ถูกต้องหรือไม่มีสิทธิ์ใช้งาน';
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
    return 'โมเดลเสียงส่งไฟล์เสียงว่างเปล่าหรือเล็กกว่า 5KB กลับมา กรุณาลองใหม่หรือเปลี่ยนโมเดล';
  }
  return `เกิดข้อผิดพลาดในการสร้างเสียง (รหัส ${status})`;
}

export async function generateSpeechWithRetry(
  input: OpenRouterTTSInput
): Promise<{ buffer: Buffer; attempts: number }> {
  const payload = buildSpeechPayload(input);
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

      return { buffer, attempts: attempt };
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
