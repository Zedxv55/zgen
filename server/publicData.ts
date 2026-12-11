/**
 * ข้อมูลที่ทุกคนอ่านเหมือนกัน (เนื้อหาเว็บ ประกาศ ไฟล์เสียงในคลัง)
 * ผ่านเซิร์ฟเวอร์ให้ CDN จำไว้ จะได้ไม่อ่าน Firestore ซ้ำทุกคน (โควตาฟรีวันละ 50,000 หน่วย หน่วยละ 4KB)
 */
type Fields = Record<string, { stringValue?: string; booleanValue?: boolean; integerValue?: string }>;

async function getDoc(url: string): Promise<{ status: number; fields: Fields }> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return { status: res.status, fields: {} };
    return { status: 200, fields: ((await res.json()) as { fields?: Fields }).fields || {} };
  } catch {
    return { status: 503, fields: {} };
  }
}

export interface PublicInfo {
  /** JSON ของ site/content (null = ยังไม่เคยตั้ง) */
  site: string | null;
  config: { allowSignups: boolean; announcement: string; updatedBy: string };
}

let last: PublicInfo | null = null;

/** คืน null ถ้าฐานข้อมูลไม่ตอบและยังไม่เคยอ่านได้ */
export async function publicInfo(docsUrl: string): Promise<{ info: PublicInfo; fresh: boolean } | null> {
  const [site, config] = await Promise.all([getDoc(`${docsUrl}/site/content`), getDoc(`${docsUrl}/system/config`)]);
  const answered = (s: number) => s === 200 || s === 404 || s === 403;
  if (!answered(site.status) || !answered(config.status)) return last && { info: last, fresh: false };
  last = {
    site: site.fields.json?.stringValue ?? null,
    config: {
      allowSignups: config.fields.allowSignups?.booleanValue ?? true,
      announcement: config.fields.announcement?.stringValue ?? '',
      updatedBy: config.fields.updatedBy?.stringValue ?? '',
    },
  };
  return { info: last, fresh: true };
}

export const VOICE_KEY = /^[A-Za-z0-9_-]{1,120}$/;
/** ต้องตรงกับ CHUNK ใน src/services/voiceLibrary.ts */
const CHUNK = 700_000;

export async function voiceFile(
  key: string,
  docsUrl: string
): Promise<{ status: number; mime?: string; data?: Buffer }> {
  let url = '';
  for (let n = 0; n < 10; n++) {
    const { status, fields } = await getDoc(`${docsUrl}/voiceAudio/${key}-${n}`);
    if (status !== 200) {
      // ชิ้นถัดไปไม่มีแล้ว = ครบ (ไฟล์ที่ยาวพอดีชิ้น) แต่ถ้าฐานข้อมูลล่มกลางทาง ห้ามส่งไฟล์ไม่ครบ
      if (n > 0 && status === 404) break;
      return { status: status === 404 || status === 403 ? 404 : 503 };
    }
    const part = fields.data?.stringValue || '';
    url += part;
    if (part.length < CHUNK) break;
  }
  const m = /^data:(audio\/[a-z0-9.+-]+)(?:;[a-z0-9=]+)*;base64,/i.exec(url);
  if (!m) return { status: 404 };
  return { status: 200, mime: m[1], data: Buffer.from(url.slice(m[0].length), 'base64') };
}
