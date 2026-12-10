import crypto from 'crypto';

/**
 * ตรวจ Firebase ID Token เอง ด้วย crypto ของ Node (ไม่ใช้ firebase-admin)
 *
 * เหตุผล: firebase-admin ดึงแพ็กเกจ jose ที่เป็น ESM อย่างเดียวมาด้วย ซึ่งบน Vercel
 * (Node 20) โหลดไม่ได้ (ERR_REQUIRE_ESM) ตัวตรวจนี้ทำตามขั้นตอนที่ Firebase กำหนด:
 * https://firebase.google.com/docs/auth/admin/verify-id-tokens#verify_id_tokens_using_a_third-party_jwt_library
 */

const JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

interface Jwk {
  kid: string;
  kty: string;
  n: string;
  e: string;
  alg?: string;
}

let keyCache: { keys: Map<string, crypto.KeyObject>; expiresAt: number } | null = null;

async function getPublicKeys(forceRefresh = false): Promise<Map<string, crypto.KeyObject>> {
  if (!forceRefresh && keyCache && keyCache.expiresAt > Date.now()) return keyCache.keys;
  const res = await fetch(JWKS_URL);
  if (!res.ok) throw new Error(`โหลดกุญแจสาธารณะของ Google ไม่สำเร็จ (HTTP ${res.status})`);
  const body = (await res.json()) as { keys: Jwk[] };
  const keys = new Map<string, crypto.KeyObject>();
  for (const jwk of body.keys || []) {
    keys.set(jwk.kid, crypto.createPublicKey({ key: jwk as unknown as crypto.JsonWebKey, format: 'jwk' }));
  }
  const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') || '')?.[1]) || 3600;
  keyCache = { keys, expiresAt: Date.now() + maxAge * 1000 };
  return keys;
}

function decodePart<T>(part: string): T {
  return JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as T;
}

export interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  email_verified: boolean;
}

export async function verifyFirebaseIdToken(token: string, projectId: string): Promise<VerifiedFirebaseToken> {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('รูปแบบ token ไม่ถูกต้อง');
  const [headerB64, payloadB64, signatureB64] = parts;

  const header = decodePart<{ alg?: string; kid?: string }>(headerB64);
  if (header.alg !== 'RS256' || !header.kid) throw new Error('token ไม่ได้เซ็นด้วย RS256');

  let keys = await getPublicKeys();
  let key = keys.get(header.kid);
  if (!key) {
    // Google หมุนกุญแจเป็นระยะ: ลองโหลดใหม่หนึ่งครั้ง
    keys = await getPublicKeys(true);
    key = keys.get(header.kid);
  }
  if (!key) throw new Error('ไม่พบกุญแจที่ใช้เซ็น token');

  const valid = crypto.verify(
    'RSA-SHA256',
    Buffer.from(`${headerB64}.${payloadB64}`),
    key,
    Buffer.from(signatureB64, 'base64url')
  );
  if (!valid) throw new Error('ลายเซ็น token ไม่ถูกต้อง');

  const p = decodePart<{
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    email_verified?: boolean;
  }>(payloadB64);
  const now = Math.floor(Date.now() / 1000);
  const skew = 60;
  if (p.aud !== projectId) throw new Error('token ไม่ได้ออกให้โปรเจกต์นี้');
  if (p.iss !== `https://securetoken.google.com/${projectId}`) throw new Error('ผู้ออก token ไม่ถูกต้อง');
  if (!p.sub || p.sub.length > 128) throw new Error('token ไม่มีรหัสผู้ใช้');
  if (!p.exp || p.exp + skew < now) throw new Error('token หมดอายุแล้ว');
  if (!p.iat || p.iat - skew > now) throw new Error('เวลาออก token ไม่ถูกต้อง');
  if (p.auth_time && p.auth_time - skew > now) throw new Error('เวลาล็อกอินไม่ถูกต้อง');

  return { uid: p.sub, email: p.email || '', email_verified: Boolean(p.email_verified) };
}
