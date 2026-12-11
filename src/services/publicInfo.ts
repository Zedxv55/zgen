import type { SystemConfig } from '../types/studio';

/** เนื้อหาเว็บกับประกาศ ผ่าน CDN ของเว็บเอง (ไม่กินโควตา Firestore) คืน null ถ้าเรียกไม่ได้ */
export interface PublicInfo {
  site: string | null;
  config: SystemConfig;
}

let asked: Promise<PublicInfo | null> | null = null;

export function publicInfo(): Promise<PublicInfo | null> {
  asked ||= fetch('/api/site')
    .then(async (r) => (r.ok && r.headers.get('content-type')?.includes('json') ? ((await r.json()) as PublicInfo) : null))
    .catch(() => null);
  return asked;
}

/** ฐานข้อมูลใช้ครบโควตาฟรีของวัน */
export const isQuotaError = (err: unknown) => /resource-exhausted|quota/i.test(`${(err as { code?: string })?.code || ''} ${(err as Error)?.message || ''}`);
