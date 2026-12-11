import { DEFAULT_SITE, mergeSite, type Site } from '../src/site/content.js';

/** เนื้อหาเว็บที่แอดมินตั้ง (ลิมิต ปิดปรับปรุง ฯลฯ) อ่านจาก Firestore แบบคนทั่วไป จำไว้ 30 วินาที */
const CACHE_MS = 30_000;
let hit: { site: Site; at: number } | null = null;

export async function getSite(docsUrl: string): Promise<Site> {
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.site;
  let site = hit?.site ?? DEFAULT_SITE;
  try {
    const res = await fetch(`${docsUrl}/site/content`, { signal: AbortSignal.timeout(2500) });
    if (res.ok) {
      const json = ((await res.json()) as { fields?: { json?: { stringValue?: string } } }).fields?.json?.stringValue;
      site = mergeSite(JSON.parse(json || 'null'));
    }
  } catch {
    // อ่านไม่ได้ ใช้ค่าล่าสุดหรือค่าเริ่มต้นไปก่อน
  }
  hit = { site, at: Date.now() };
  return site;
}
