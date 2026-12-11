/**
 * ตรวจ API Key (sk_studio_…) โดยไม่ต้องมีสิทธิ์แอดมินของ Firebase
 *
 * เอกสาร keyLookup/{sha256 ของคีย์} อ่านได้เฉพาะคนที่รู้คีย์เต็ม และ firestore.rules เป็นคนเช็กให้ว่า
 * คีย์ยังไม่ถูกระงับ/ลบ และเจ้าของยังไม่ถูกปิดบัญชี ถ้าอ่านได้ = คีย์ใช้ได้
 */
export const API_KEY_PATTERN = /^sk_studio_[a-f0-9]{48}$/;

const CACHE_MS = 30_000;
const cache = new Map<string, { uid: string; until: number }>();

export type KeyCheck = { ok: true; uid: string } | { ok: false; status: 401 | 503; error: string };

export async function checkApiKey(
  keyHash: string,
  docsUrl: string,
  fetcher: typeof fetch = fetch,
  now = Date.now()
): Promise<KeyCheck> {
  const hit = cache.get(keyHash);
  if (hit && hit.until > now) return { ok: true, uid: hit.uid };
  // ฐานข้อมูลล่ม: คีย์ที่เพิ่งใช้ได้ภายใน 12 ชั่วโมง ให้ใช้ต่อ
  const down: KeyCheck = hit && now - hit.until < 43_200_000 ? { ok: true, uid: hit.uid } : { ok: false, status: 503, error: 'ตรวจคีย์ไม่สำเร็จชั่วคราว กรุณาลองใหม่อีกครั้ง' };
  let res: Response;
  try {
    res = await fetcher(`${docsUrl}/keyLookup/${keyHash}`);
  } catch {
    return down;
  }
  if (res.status === 429 || res.status >= 500) return down;
  const uid = res.ok
    ? ((await res.json()) as { fields?: { uid?: { stringValue?: string } } }).fields?.uid?.stringValue
    : undefined;
  if (!uid) {
    cache.delete(keyHash);
    return {
      ok: false,
      status: 401,
      error: 'คีย์นี้ใช้ไม่ได้ อาจถูกลบ ถูกระงับ หรือยังไม่เปิดใช้งาน ให้เจ้าของคีย์ล็อกอินแล้วเปิดหน้า /developers บนเว็บ 1 ครั้ง จากนั้นลองใหม่',
    };
  }
  if (cache.size > 5000) cache.clear();
  cache.set(keyHash, { uid, until: now + CACHE_MS });
  return { ok: true, uid };
}

/**
 * บันทึกการใช้ผ่าน API ให้แอดมินนับรวมได้ (ไม่เก็บข้อความ) กฎ Firestore ยอมให้เขียนเฉพาะคีย์ที่ยังใช้ได้
 * บันทึกไม่สำเร็จก็ยังส่งเสียงให้ผู้ใช้ตามปกติ
 */
export async function logApiUsage(
  docsUrl: string,
  use: { id: string; uid: string; keyHash: string; model: string; chars: number }
): Promise<void> {
  try {
    const res = await fetch(`${docsUrl}:commit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(2500),
      body: JSON.stringify({
        writes: [
          {
            update: {
              name: `${docsUrl.slice(docsUrl.indexOf('projects/'))}/apiUsage/${use.id}`,
              fields: {
                uid: { stringValue: use.uid },
                key: { stringValue: use.keyHash },
                model: { stringValue: use.model },
                chars: { integerValue: String(use.chars) },
              },
            },
            updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
            currentDocument: { exists: false },
          },
        ],
      }),
    });
    if (!res.ok) console.error(`[api-usage] บันทึกไม่สำเร็จ HTTP ${res.status}`);
  } catch (e) {
    console.error(`[api-usage] ${e instanceof Error ? e.message : e}`);
  }
}
