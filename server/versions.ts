import crypto from 'crypto';

/**
 * รุ่นของ zgen กับเครื่องเสียงจริงที่อยู่ข้างหลัง (ฝั่งเซิร์ฟเวอร์เท่านั้น ผู้ใช้ไม่เห็น)
 *
 * เอกสาร models/{id} ใน Firestore ผู้ใช้อ่านได้ ค่าใน openrouterModelId จึงเก็บแบบเข้ารหัส ("z1.…")
 * เซิร์ฟเวอร์ถอดรหัสด้วย MODEL_SECRET (ถ้าไม่ได้ตั้ง ใช้ OPENROUTER_API_KEY แทน)
 */
export const ENGINE_FREE = 'free-tts';
/** นำหน้าชื่อโมเดลด้วย paid: = เรียกด้วยคีย์ OPENROUTER_API_KEY_PAID (แยกโควตากับคนใช้ฟรี) */
export const PAID_PREFIX = 'paid:';

export const DEFAULT_ENGINES: Record<string, string> = {
  'zgen-v1': 'fish-audio/s3-pro:free',
  'zgen-free': ENGINE_FREE,
};

export function isValidEngine(engine: string): boolean {
  const model = engine.startsWith(PAID_PREFIX) ? engine.slice(PAID_PREFIX.length) : engine;
  return engine === ENGINE_FREE || (model.length <= 90 && /^[a-z0-9~][\w.-]*\/[\w.-]+(:[\w.-]+)?$/i.test(model));
}

function sealKey(secret: string): Buffer {
  return crypto.createHash('sha256').update(`zgen-model-seal:${secret}`).digest();
}

export function sealEngine(engine: string, secret: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', sealKey(secret), iv);
  const data = Buffer.concat([cipher.update(engine, 'utf8'), cipher.final()]);
  return `z1.${Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64url')}`;
}

/** คืน null ถ้าถอดไม่ได้ (เช่นเปลี่ยน MODEL_SECRET หรือ OPENROUTER_API_KEY ไปแล้ว) */
export function openEngine(stored: string, secret: string): string | null {
  if (!stored.startsWith('z1.')) return isValidEngine(stored) ? stored : null;
  try {
    const raw = Buffer.from(stored.slice(3), 'base64url');
    const d = crypto.createDecipheriv('aes-256-gcm', sealKey(secret), raw.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(raw.subarray(12, 28));
    const engine = Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8');
    return isValidEngine(engine) ? engine : null;
  } catch {
    return null;
  }
}

export interface VersionDoc {
  id: string;
  displayName: string;
  openrouterModelId: string;
  maxChars: number;
  costPerChar: number;
}

/**
 * เลือกรุ่นจากรายการที่เปิดใช้ใน Firestore
 * ยังไม่มีเอกสาร zgen-* เลย = แอดมินยังไม่ได้ตั้งค่า ใช้ค่าเริ่มต้นในโค้ด
 */
export function resolveVersion(
  id: string,
  enabledDocs: VersionDoc[],
  secret: string
): { displayName: string; engine: string; maxChars: number; costPerChar: number } | null {
  const configured = enabledDocs.some((d) => d.id.startsWith('zgen-'));
  const doc = enabledDocs.find((d) => d.id === id);
  if (doc) {
    const engine = openEngine(doc.openrouterModelId, secret) || DEFAULT_ENGINES[id];
    return engine
      ? { displayName: doc.displayName, engine, maxChars: doc.maxChars || 2000, costPerChar: doc.costPerChar || 0 }
      : null;
  }
  if (!configured && DEFAULT_ENGINES[id]) {
    return { displayName: id === 'zgen-free' ? 'zgen free' : 'zgen v1', engine: DEFAULT_ENGINES[id], maxChars: 2000, costPerChar: 0 };
  }
  return null;
}
