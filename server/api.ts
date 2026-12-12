import express from 'express';
import dotenv from 'dotenv';
import firebaseConfigJson from '../firebase-applet-config.json' with { type: 'json' };
import crypto from 'crypto';
import { verifyFirebaseIdToken } from './firebaseToken.js';
import {
  buildOpenRouterSpeechBody,
  calculateGenerationCost,
  extractOpenRouterMessage,
  checkSlidingWindowRateLimit,
  countChars,
  isAdminEmail,
  MAX_RETRIES,
  MIN_AUDIO_BYTES,
  needsPcmFallback,
  parsePcmContentType,
  pcmToWav,
  rateLimitMessageThai,
  RETRY_DELAY_MS,
  cleanApiKey,
  toSpeakableText,
  shouldRetryOpenRouterResponse,
  translateOpenRouterErrorToThai,
} from '../src/utils/studioLogic.js';
import { API_KEY_PATTERN, checkApiKey, logApiUsage } from './apiKeys.js';
import { API_VOICES, builtinReference, findApiVoice } from './apiVoices.js';
import { addVisit, liveNumbers, publicInfo, VOICE_KEY, voiceFile } from './publicData.js';
import { getSite } from './siteConfig.js';
import { freeVoicePreview, isFreeVoice, prepareFreeText, synthesizeFree } from './freeTts.js';
import { DEFAULT_ENGINES, ENGINE_FREE, PAID_PREFIX, isValidEngine, openEngine, resolveVersion, sealEngine, type VersionDoc } from './versions.js';

dotenv.config();

const OPENROUTER_SPEECH_URL = 'https://openrouter.ai/api/v1/audio/speech';

// firebase-applet-config.json (import ตรงๆ เพื่อให้ Vercel รวมไฟล์นี้ไปด้วย)
const firebaseConfig: { projectId: string; firestoreDatabaseId?: string } = firebaseConfigJson;
const FIRESTORE_DOCS = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId || '(default)'}/documents`;


// In-memory rate limit tracking for preview server (10 req/min/user)
const userRateLimitBuckets = new Map<string, number[]>();
// ลิมิตรวมทั้งเว็บ (ทุกคนรวมกัน)
let globalRateLimitBucket: number[] = [];
// zgen free นับลิมิตแยก ไม่กินโควตาของ zgen v1
const freeUserBuckets = new Map<string, number[]>();
let freeGlobalBucket: number[] = [];
let previewBucket: number[] = [];
let voiceFileBucket: number[] = [];

/** กุญแจเข้ารหัสชื่อเครื่องเสียงใน Firestore */
const modelSecret = () => process.env.MODEL_SECRET?.trim() || cleanApiKey(process.env.OPENROUTER_API_KEY) || 'zgen-dev';

class NonRetryableError extends Error {}
/** เครื่องเสียงติดลิมิตชั่วคราว ให้ผู้ใช้รอแล้วส่งใหม่ */
class BusyError extends NonRetryableError {}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// จำว่าโมเดลไหนส่งได้แค่ PCM (เช่น HeyGen) จะได้ไม่ต้องลอง mp3 ก่อนทุกครั้ง
const pcmOnlyModels = new Set<string>();

async function callOpenRouterTTS(params: {
  openrouterModelId: string;
  text: string;
  voice?: string;
  referenceAudioDataUrl?: string;
  referenceText?: string;
  speed?: number;
}): Promise<{ buffer: Buffer; attempts: number; mimeType: string }> {
  // รุ่นสำหรับคนจ่ายเงินใช้อีกคีย์ จะได้ไม่แย่งโควตากับคนใช้ฟรี
  const paid = params.openrouterModelId.startsWith(PAID_PREFIX);
  if (paid) params = { ...params, openrouterModelId: params.openrouterModelId.slice(PAID_PREFIX.length) };
  const keyName = paid ? 'OPENROUTER_API_KEY_PAID' : 'OPENROUTER_API_KEY';
  const apiKey = cleanApiKey(process.env[keyName]);
  if (!apiKey) {
    throw new NonRetryableError(`ยังไม่ได้ตั้งค่า ${keyName} ใน Environment Variables ของเว็บ`);
  }
  if (!apiKey.startsWith('sk-or-')) {
    // OpenRouter จะตอบแค่ "Missing Authentication header" ซึ่งเดายาก จึงบอกตรงๆ ตรงนี้
    throw new NonRetryableError(
      `ค่า ${keyName} ที่ตั้งไว้ไม่ใช่คีย์ของ OpenRouter (ต้องขึ้นต้นด้วย sk-or-v1- แต่ค่าที่ตั้งขึ้นต้นด้วย "${apiKey.slice(0, 4)}…" ยาว ${apiKey.length} ตัวอักษร) ` +
        'ให้แก้ค่าใน Environment Variables / Secrets แล้ว deploy ใหม่'
    );
  }

  let responseFormat: 'mp3' | 'pcm' = pcmOnlyModels.has(params.openrouterModelId) ? 'pcm' : 'mp3';
  // ชื่อเว็บ zgen ให้อ่านว่า "ซีเจน" ทุกโมเดล
  params = { ...params, text: toSpeakableText(params.text) };
  let body = buildOpenRouterSpeechBody({ ...params, responseFormat });
  let lastStatus = 500;
  let lastErrorText = '';

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const response = await fetch(OPENROUTER_SPEECH_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
          'X-Title': 'zgen',
        },
        body: JSON.stringify(body),
      });

      lastStatus = response.status;

      if (!response.ok) {
        lastErrorText = await response.text().catch(() => '');
        if (responseFormat === 'mp3' && needsPcmFallback(response.status, lastErrorText)) {
          // โมเดลนี้ส่งได้แค่ PCM: เปลี่ยนรูปแบบแล้วส่งใหม่ทันที (ไม่นับเป็นการลองซ้ำ)
          pcmOnlyModels.add(params.openrouterModelId);
          responseFormat = 'pcm';
          body = buildOpenRouterSpeechBody({ ...params, responseFormat });
          attempt--;
          continue;
        }
        if (shouldRetryOpenRouterResponse(response.status, 0) && attempt < MAX_RETRIES) {
          await sleep(RETRY_DELAY_MS);
          continue;
        }
        if (response.status === 429 && !/per.day/i.test(lastErrorText)) throw new BusyError('busy');
        throw new NonRetryableError(translateOpenRouterErrorToThai(response.status, lastErrorText));
      }

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      if (shouldRetryOpenRouterResponse(response.status, buffer.byteLength)) {
        if (attempt < MAX_RETRIES) {
          await sleep(RETRY_DELAY_MS);
          continue;
        }
        throw new Error(translateOpenRouterErrorToThai(200));
      }

      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('pcm') || responseFormat === 'pcm') {
        const { rate, channels } = parsePcmContentType(contentType);
        return { buffer: Buffer.from(pcmToWav(buffer, rate, channels)), attempts: attempt, mimeType: 'audio/wav' };
      }
      return { buffer, attempts: attempt, mimeType: 'audio/mpeg' };
    } catch (error) {
      if (error instanceof NonRetryableError) throw error;
      if (attempt < MAX_RETRIES) {
        await sleep(RETRY_DELAY_MS);
        continue;
      }
      if (error instanceof Error) {
        throw error;
      }
      throw new Error(translateOpenRouterErrorToThai(lastStatus, lastErrorText));
    }
  }

  throw new Error(translateOpenRouterErrorToThai(lastStatus, lastErrorText));
}

async function verifyBearerToken(authHeader?: string): Promise<
  | { type: 'firebase'; uid: string; email: string; emailVerified: boolean; idToken: string }
  | { type: 'apiKey'; keyHash: string }
  | null
> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  if (token.startsWith('sk_studio_')) {
    if (!API_KEY_PATTERN.test(token)) return null;
    return { type: 'apiKey', keyHash: crypto.createHash('sha256').update(token).digest('hex') };
  }

  try {
    const decoded = await verifyFirebaseIdToken(token, firebaseConfig.projectId);
    return {
      type: 'firebase',
      uid: decoded.uid,
      email: decoded.email || '',
      emailVerified: Boolean(decoded.email_verified),
      idToken: token,
    };
  } catch {
    return null;
  }
}

// อ่าน Firestore ด้วยสิทธิ์ของผู้เรียก (ไม่ส่ง idToken = สิทธิ์คนทั่วไป) ตาม firestore.rules
async function firestoreRestGetDoc(collectionPath: string, docId: string, idToken?: string) {
  const res = await fetch(`${FIRESTORE_DOCS}/${collectionPath}/${docId}`, {
    headers: idToken ? { Authorization: `Bearer ${idToken}` } : {},
  });
  if (!res.ok) return null;
  return res.json();
}

const userHits = new Map<string, { doc: unknown; at: number }>();
/** ข้อมูลผู้ใช้ (ปิดบัญชี โทเค็น) จำไว้ 60 วินาที คนที่กดสร้างติดๆ กันจะได้ไม่อ่านซ้ำทุกครั้ง */
async function cachedUser(uid: string, idToken: string): Promise<unknown> {
  const hit = userHits.get(uid);
  if (hit && Date.now() - hit.at < 60_000) return hit.doc;
  const docJson = await firestoreRestGetDoc('users', uid, idToken);
  if (userHits.size > 5000) userHits.clear();
  if (docJson) userHits.set(uid, { doc: docJson, at: Date.now() });
  return docJson;
}

/** ตรวจ API Key ถ้าใช้ไม่ได้จะตอบ error ให้เลยแล้วคืน null */
async function apiKeyUid(keyHash: string, res: express.Response): Promise<string | null> {
  const check = await checkApiKey(keyHash, FIRESTORE_DOCS);
  if (check.ok === true) return check.uid;
  res.status(check.status).json({ error: check.error });
  return null;
}

/** รุ่นที่เปิดอยู่ สำหรับผู้เรียกด้วย API Key (กฎเปิดให้อ่านเฉพาะ zgen-* ที่เปิดใช้) */
let versionsHit: { docs: VersionDoc[]; at: number } | null = null;
async function fetchPublicVersions(): Promise<VersionDoc[]> {
  if (versionsHit && Date.now() - versionsHit.at < 60_000) return versionsHit.docs;
  const docs = await Promise.all(
    Object.keys(DEFAULT_ENGINES).map((id) => firestoreRestGetDoc('models', id).then(parseFirestoreDoc).catch(() => null))
  );
  versionsHit = { docs: docs.filter((d) => Boolean(d?.id)) as unknown as VersionDoc[], at: Date.now() };
  return versionsHit.docs;
}

function fromFirestoreValue(val: Record<string, unknown>): unknown {
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('arrayValue' in val) {
    const values = (val.arrayValue as { values?: Record<string, unknown>[] })?.values || [];
    return values.map(fromFirestoreValue);
  }
  if ('mapValue' in val) {
    const fields = (val.mapValue as { fields?: Record<string, Record<string, unknown>> })?.fields || {};
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return null;
}

function parseFirestoreDoc(docJson: { fields?: Record<string, Record<string, unknown>> } | null) {
  if (!docJson?.fields) return null;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(docJson.fields)) {
    out[k] = fromFirestoreValue(v);
  }
  return out;
}

let modelsHit: { docs: VersionDoc[]; at: number } | null = null;
/** รุ่นที่เปิดใช้ (ทุกคนเห็นเหมือนกัน จำไว้ 60 วินาที) */
async function fetchEnabledModelDocs(idToken: string): Promise<VersionDoc[]> {
  if (modelsHit && Date.now() - modelsHit.at < 60_000) return modelsHit.docs;
  const docs = await readEnabledModelDocs(idToken);
  if (docs.length) modelsHit = { docs, at: Date.now() };
  return docs;
}

async function readEnabledModelDocs(idToken: string): Promise<VersionDoc[]> {
  try {
    const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
    const r = await fetch(
      `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${databaseId}/documents:runQuery`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'models' }],
            where: { fieldFilter: { field: { fieldPath: 'enabled' }, op: 'EQUAL', value: { booleanValue: true } } },
          },
        }),
      }
    );
    if (!r.ok) return [];
    const rows = (await r.json()) as Array<{ document?: { fields?: Record<string, Record<string, unknown>> } }>;
    return rows
      .map((x) => parseFirestoreDoc(x.document || null) as unknown as VersionDoc | null)
      .filter((x): x is VersionDoc => Boolean(x?.id))
      .sort((a, b) => Number((a as unknown as { order?: number }).order ?? 0) - Number((b as unknown as { order?: number }).order ?? 0));
  } catch {
    return [];
  }
}

/**
 * สร้างแอป Express ที่มีเฉพาะ API (/api/*)
 * ใช้ทั้งใน server.ts (AI Studio / Cloud Run / เครื่องตัวเอง) และ api/index.ts (Vercel)
 */
export function createApiApp() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      hasOpenRouterKey: Boolean(cleanApiKey(process.env.OPENROUTER_API_KEY)),
      hasPaidKey: Boolean(cleanApiKey(process.env.OPENROUTER_API_KEY_PAID)),
    });
  });

  // GET /api/admin/key-status — แอดมินตรวจว่า OpenRouter ยอมรับคีย์ที่ตั้งไว้ไหม (ไม่ส่งคีย์ออกไป)
  app.get('/api/admin/key-status', async (req, res) => {
    const authResult = await verifyBearerToken(req.headers.authorization);
    if (!authResult || authResult.type !== 'firebase' || !authResult.emailVerified || !isAdminEmail(authResult.email)) {
      res.status(403).json({ error: 'เฉพาะผู้ดูแลระบบเท่านั้น' });
      return;
    }
    const keyName = req.query.slot === 'paid' ? 'OPENROUTER_API_KEY_PAID' : 'OPENROUTER_API_KEY';
    const key = cleanApiKey(process.env[keyName]);
    if (!key) {
      res.json({ hasKey: false, valid: false, message: `ยังไม่ได้ตั้งค่า ${keyName} ใน Environment Variables` });
      return;
    }
    const looksRight = key.startsWith('sk-or-');
    try {
      const r = await fetch('https://openrouter.ai/api/v1/key', { headers: { Authorization: `Bearer ${key}` } });
      const text = await r.text();
      if (!r.ok) {
        res.json({
          hasKey: true,
          valid: false,
          keyLength: key.length,
          looksRight,
          status: r.status,
          message: extractOpenRouterMessage(text) || `HTTP ${r.status}`,
        });
        return;
      }
      const data = (JSON.parse(text) as { data?: Record<string, unknown> }).data || {};
      res.json({
        hasKey: true,
        valid: true,
        keyLength: key.length,
        looksRight,
        label: data.label,
        limitRemaining: data.limit_remaining,
        freeModelDailyRequests: data.free_model_daily_requests,
      });
    } catch (err) {
      res.json({ hasKey: true, valid: false, message: err instanceof Error ? err.message : 'เชื่อมต่อ OpenRouter ไม่ได้' });
    }
  });

  // GET /api/models
  app.get('/api/models', async (req, res) => {
    const authResult = await verifyBearerToken(req.headers.authorization);
    if (!authResult) {
      res.status(401).json({ error: 'กรุณายืนยันตัวตนด้วย Bearer Token หรือ API Key' });
      return;
    }

    // บอกเฉพาะข้อมูลที่ผู้ใช้ควรเห็น ไม่บอกเครื่องเสียงจริง
    if (authResult.type === 'apiKey' && !(await apiKeyUid(authResult.keyHash, res))) return;
    const docs = authResult.type === 'firebase' ? await fetchEnabledModelDocs(authResult.idToken) : await fetchPublicVersions();
    const ids = docs.some((d) => d.id.startsWith('zgen-'))
      ? docs.filter((d) => d.id.startsWith('zgen-')).map((d) => d.id)
      : Object.keys(DEFAULT_ENGINES);
    const models = ids.flatMap((id) => {
      const v = resolveVersion(id, docs, modelSecret());
      return v ? [{ id, displayName: v.displayName, maxChars: v.maxChars, costPerChar: v.costPerChar }] : [];
    });
    res.json({ models });
  });

  // GET /api/site — เนื้อหาเว็บและประกาศ (CDN จำไว้ 1 นาที ฐานข้อมูลล่มก็ยังส่งของเดิม)
  app.get('/api/site', async (_req, res) => {
    const r = await publicInfo(FIRESTORE_DOCS);
    if (!r) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(503).json({ error: 'ฐานข้อมูลไม่ว่างชั่วคราว' });
      return;
    }
    res.setHeader('Cache-Control', r.fresh ? 'public, max-age=0, s-maxage=60, stale-while-revalidate=86400, stale-if-error=86400' : 'public, max-age=0, s-maxage=30');
    res.json(r.info);
  });

  // GET /api/live — ตัวเลขสดบนหน้าปก
  app.get('/api/live', async (_req, res) => {
    const live = await liveNumbers(FIRESTORE_DOCS);
    if (live === undefined) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(503).json({ error: 'ฐานข้อมูลไม่ว่างชั่วคราว' });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=15, stale-while-revalidate=30');
    res.json({ live });
  });

  // POST /api/visit — นับคนเข้าชม
  app.post('/api/visit', async (req, res) => {
    const ip = String(req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim();
    await addVisit(ip, FIRESTORE_DOCS);
    res.setHeader('Cache-Control', 'no-store');
    res.status(204).end();
  });

  // GET /api/voice-file/:key — ไฟล์เสียงในคลังของแอดมิน (ชื่อไม่ซ้ำและไม่เปลี่ยน จึงจำได้ตลอด)
  app.get('/api/voice-file/:key', async (req, res) => {
    const check = checkSlidingWindowRateLimit(voiceFileBucket, Date.now(), 60);
    res.setHeader('Cache-Control', 'no-store');
    if (!VOICE_KEY.test(req.params.key) || !check.allowed) {
      res.status(check.allowed ? 404 : 429).json({ error: 'ไม่พบไฟล์เสียงนี้' });
      return;
    }
    voiceFileBucket = check.updatedTimestamps;
    const f = await voiceFile(req.params.key, FIRESTORE_DOCS);
    if (f.status !== 200 || !f.data || !f.mime) {
      res.status(f.status).json({ error: 'ไม่พบไฟล์เสียงนี้' });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable');
    res.setHeader('Content-Type', f.mime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end(f.data);
  });

  // GET /api/voices — เสียงที่เรียกผ่าน API ได้
  app.get('/api/voices', (_req, res) => {
    res.json({ voices: API_VOICES });
  });

  // GET /api/voice-preview/:id — เสียงตัวอย่างของ zgen free (แคชที่ CDN ได้นาน)
  app.get('/api/voice-preview/:id', async (req, res) => {
    const id = req.params.id;
    if (!isFreeVoice(id)) {
      res.status(404).json({ error: 'ไม่พบเสียงนี้' });
      return;
    }
    const check = checkSlidingWindowRateLimit(previewBucket, Date.now(), 120);
    if (!check.allowed) {
      res.setHeader('Retry-After', String(check.retryAfterSec));
      res.status(429).json({ error: 'มีคนฟังตัวอย่างเยอะ กรุณาลองใหม่อีกครั้ง' });
      return;
    }
    previewBucket = check.updatedTimestamps;
    try {
      const audio = await freeVoicePreview(id);
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=2592000');
      res.end(audio);
    } catch {
      res.status(502).json({ error: 'โหลดเสียงตัวอย่างไม่สำเร็จ' });
    }
  });

  // POST /api/admin/engines — เข้ารหัส (seal) หรือถอดรหัส (open) ชื่อเครื่องเสียงของแต่ละรุ่น เฉพาะแอดมิน
  app.post('/api/admin/engines', async (req, res) => {
    const authResult = await verifyBearerToken(req.headers.authorization);
    if (!authResult || authResult.type !== 'firebase' || !authResult.emailVerified || !isAdminEmail(authResult.email)) {
      res.status(403).json({ error: 'เฉพาะผู้ดูแลระบบเท่านั้น' });
      return;
    }
    const { seal, open } = (req.body || {}) as { seal?: unknown; open?: unknown };
    if (typeof seal === 'string') {
      const engine = seal.trim();
      if (!isValidEngine(engine)) {
        res.status(400).json({ error: 'ชื่อโมเดลไม่ถูกต้อง ตัวอย่าง: ผู้ให้บริการ/ชื่อโมเดล:free' });
        return;
      }
      res.json({ sealed: sealEngine(engine, modelSecret()) });
      return;
    }
    const items = Array.isArray(open) ? (open as Array<{ id?: unknown; value?: unknown }>).slice(0, 100) : [];
    const engines: Record<string, { engine: string; broken: boolean }> = {};
    for (const it of items) {
      const id = String(it.id || '');
      const value = String(it.value || '');
      const opened = openEngine(value, modelSecret());
      engines[id] = { engine: opened || DEFAULT_ENGINES[id] || '', broken: !opened && value.startsWith('z1.') };
    }
    res.json({ engines, freeEngine: ENGINE_FREE, secretSet: Boolean(process.env.MODEL_SECRET?.trim()) });
  });

  // GET /api/me
  app.get('/api/me', async (req, res) => {
    const authResult = await verifyBearerToken(req.headers.authorization);
    if (!authResult) {
      res.status(401).json({ error: 'กรุณายืนยันตัวตนด้วย Bearer Token หรือ API Key' });
      return;
    }
    if (authResult.type === 'apiKey') {
      const uid = await apiKeyUid(authResult.keyHash, res);
      if (uid) res.json({ user: { uid }, keyActive: true });
      return;
    }
    const docJson = await firestoreRestGetDoc('users', authResult.uid, authResult.idToken);
    const profile = parseFirestoreDoc(docJson);
    if (!profile) {
      res.status(404).json({ error: 'ไม่พบข้อมูลผู้ใช้' });
      return;
    }
    res.json({ user: profile });
  });

  // GET /api/history
  app.get('/api/history', async (req, res) => {
    const authResult = await verifyBearerToken(req.headers.authorization);
    if (!authResult) {
      res.status(401).json({ error: 'กรุณายืนยันตัวตนด้วย Bearer Token หรือ API Key' });
      return;
    }
    if (authResult.type === 'apiKey') {
      res.status(400).json({ error: 'ดูประวัติได้บนหน้าเว็บเท่านั้น เสียงที่สร้างผ่าน API จะไม่ถูกเก็บไว้' });
      return;
    }

    const projectId = firebaseConfig.projectId;
    const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
    const queryUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents:runQuery`;
    const qRes = await fetch(queryUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authResult.idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'generations' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'uid' },
              op: 'EQUAL',
              value: { stringValue: authResult.uid },
            },
          },
          limit: 50,
        },
      }),
    });
    if (!qRes.ok) {
      res.json({ history: [] });
      return;
    }
    const rows = (await qRes.json()) as Array<{ document?: { fields?: Record<string, Record<string, unknown>> } }>;
    const history = rows.map((r) => parseFirestoreDoc(r.document || null)).filter(Boolean);
    res.json({ history });
  });

  // POST /api/generate — Proxy TTS request to OpenRouter safely on server
  app.post('/api/generate', async (req, res) => {
    const authResult = await verifyBearerToken(req.headers.authorization);
    if (!authResult) {
      res.status(401).json({ error: 'กรุณาเข้าสู่ระบบหรือส่ง Bearer API Key ที่ถูกต้อง' });
      return;
    }

    const viaKey = authResult.type === 'apiKey';
    let uid: string;
    let idToken: string | undefined;
    if (authResult.type === 'apiKey') {
      const keyUid = await apiKeyUid(authResult.keyHash, res);
      if (!keyUid) return;
      uid = keyUid;
    } else {
      if (!authResult.emailVerified) {
        res.status(403).json({ error: 'กรุณายืนยันอีเมลก่อนใช้งาน' });
        return;
      }
      uid = authResult.uid;
      idToken = authResult.idToken;
    }

    const site = await getSite(FIRESTORE_DOCS);
    const { modelId, model, text, isAdminTest, speed, pitch, format } = req.body || {};
    let { voice, referenceAudioBase64, referenceText } = req.body || {};
    const isAdmin = authResult.type === 'firebase' && isAdminEmail(authResult.email);

    if (!isAdmin && (site.limits.stop || site.maintenance.on)) {
      res.status(503).json({ error: site.maintenance.on ? site.maintenance.message : site.limits.stopMessage });
      return;
    }
    if (viaKey && !site.limits.apiOn) {
      res.status(503).json({ error: 'ตอนนี้ปิดการใช้งานผ่าน API ชั่วคราว' });
      return;
    }
    if (typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'กรุณาพิมพ์ข้อความที่ต้องการสร้างเสียง' });
      return;
    }
    if (isAdminTest && !isAdmin) {
      res.status(403).json({ error: 'เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถทดสอบโมเดลได้' });
      return;
    }

    // รุ่นที่ขอ กับข้อมูลผู้ใช้ (อ่านด้วยสิทธิ์ของผู้ใช้เอง)
    const askedModel = String(modelId || model || '').trim().toLowerCase().replace(/\s+/g, '-');
    let targetModelKey = askedModel || 'zgen-v1';
    if (viaKey && !referenceAudioBase64) {
      // เรียกผ่าน API: ระบุเสียงด้วยชื่อหรือ id แล้วระบบเลือกรุ่นและไฟล์เสียงต้นแบบให้
      const found = findApiVoice(voice, askedModel || undefined);
      if (!found) {
        res.status(400).json({ error: 'ไม่พบเสียงหรือรุ่นนี้ ดูรายชื่อได้ที่ GET /api/voices' });
        return;
      }
      targetModelKey = found.model;
      if (found.model === 'zgen-v1') {
        const ref = await builtinReference(found.id).catch((e) => {
          console.error(`[generate] ${e}`);
          return null;
        });
        if (!ref) {
          res.status(500).json({ error: 'โหลดเสียงนี้ไม่สำเร็จ กรุณาเลือกเสียงอื่น' });
          return;
        }
        referenceAudioBase64 = ref.audio;
        referenceText = ref.text;
        voice = undefined;
      } else {
        voice = found.id;
      }
    }
    const [docs, userDocJson] = await Promise.all([
      idToken ? fetchEnabledModelDocs(idToken) : fetchPublicVersions(),
      idToken ? cachedUser(uid, idToken) : null,
    ]);
    const userDoc = parseFirestoreDoc(userDocJson as Parameters<typeof parseFirestoreDoc>[0]);
    if (userDoc?.disabled === true) {
      res.status(403).json({ error: 'บัญชีของคุณถูกระงับการใช้งานชั่วคราว' });
      return;
    }
    let version = resolveVersion(targetModelKey, docs, modelSecret());
    if (!version && isAdminTest) {
      // แอดมินทดสอบรุ่นที่ปิดอยู่ได้
      const d = parseFirestoreDoc(await firestoreRestGetDoc('models', targetModelKey, idToken));
      if (d) version = resolveVersion(targetModelKey, [d as unknown as VersionDoc], modelSecret());
    }
    if (!version) {
      res.status(400).json({ error: 'รุ่นเสียงนี้ยังไม่เปิดให้ใช้งาน กรุณารีเฟรชหน้าแล้วเลือกรุ่นใหม่' });
      return;
    }
    const free = version.engine === ENGINE_FREE;

    // Rate limit: เช็กทั้งต่อผู้ใช้และรวมทั้งเว็บก่อน แล้วค่อยนับ คำขอที่ถูกปฏิเสธจะไม่กินโควตา
    const now = Date.now();
    const buckets = free ? freeUserBuckets : userRateLimitBuckets;
    const globalLimit = free ? site.limits.freeTotal : site.limits.v1Total;
    const userLimit = free ? site.limits.freePerUser : site.limits.v1PerUser;
    const userCheck = checkSlidingWindowRateLimit(buckets.get(uid) || [], now, userLimit);
    const globalCheck = checkSlidingWindowRateLimit(free ? freeGlobalBucket : globalRateLimitBucket, now, globalLimit);
    if (!userCheck.allowed || !globalCheck.allowed) {
      const scope = !userCheck.allowed ? 'user' : 'global';
      const retryAfterSec = Math.max(userCheck.retryAfterSec, globalCheck.retryAfterSec);
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({ error: rateLimitMessageThai(scope, retryAfterSec, scope === 'user' ? userLimit : globalLimit), retryAfterSec, scope });
      return;
    }
    buckets.set(uid, userCheck.updatedTimestamps);
    if (free) freeGlobalBucket = globalCheck.updatedTimestamps;
    else globalRateLimitBucket = globalCheck.updatedTimestamps;

    const chars = countChars(text.trim());
    if (chars > version.maxChars) {
      res.status(400).json({ error: `ข้อความยาวเกินกำหนด (${chars}/${version.maxChars} ตัวอักษร)` });
      return;
    }

    const voiceId = isAdminTest && !voice ? 'th-01' : voice;
    if (free) {
      if (referenceAudioBase64) {
        res.status(400).json({ error: 'zgen free โคลนเสียงไม่ได้ กรุณาเปลี่ยนเป็น zgen v1' });
        return;
      }
      if (!isFreeVoice(voiceId)) {
        res.status(400).json({ error: 'เสียงนี้ใช้กับ zgen free ไม่ได้ กรุณาเลือกเสียงใหม่' });
        return;
      }
      if (!prepareFreeText(text)) {
        res.status(400).json({ error: 'zgen free ไม่อ่านแท็กอารมณ์ กรุณาพิมพ์ข้อความเพิ่ม' });
        return;
      }
    }

    const unlimited = userDoc ? Boolean(userDoc.unlimited) : true;
    const tokenBalance = userDoc ? Number(userDoc.tokenBalance || 0) : 10000;
    const cost = calculateGenerationCost(chars, version.costPerChar, unlimited);
    if (!unlimited && tokenBalance < cost) {
      res.status(402).json({
        error: `โทเค็นไม่เพียงพอ (ต้องใช้ ${cost} โทเค็น คงเหลือ ${tokenBalance} โทเค็น)`,
      });
      return;
    }

    const safeSpeed = Math.min(2, Math.max(0.5, Number(speed) || 1));
    const startedAt = Date.now();
    try {
      const { buffer, mimeType } = free
        ? {
            buffer: await synthesizeFree({
              voiceId,
              text: toSpeakableText(text.trim()),
              speed: safeSpeed,
              pitch: Number(pitch) || 0,
            }),
            mimeType: 'audio/mpeg',
          }
        : await callOpenRouterTTS({
            openrouterModelId: version.engine,
            text: text.trim(),
            voice: typeof voice === 'string' && !isFreeVoice(voice) ? voice : undefined,
            referenceAudioDataUrl: typeof referenceAudioBase64 === 'string' ? referenceAudioBase64 : undefined,
            referenceText: typeof referenceText === 'string' ? referenceText : undefined,
            speed: safeSpeed,
          });

      const id = `gen_${Date.now().toString(36)}${crypto.randomBytes(3).toString('hex')}`;
      if (authResult.type === 'apiKey') {
        // รอให้บันทึกเสร็จก่อนตอบ เพราะ Vercel หยุดทำงานทันทีที่ตอบแล้ว
        await logApiUsage(FIRESTORE_DOCS, { id, uid, keyHash: authResult.keyHash, model: targetModelKey, chars });
      }
      if (format === 'audio') {
        res.setHeader('Content-Type', mimeType);
        res.end(buffer);
        return;
      }
      res.json({
        id,
        audioBase64: buffer.toString('base64'),
        mimeType,
        byteLength: buffer.byteLength,
        chars,
        cost,
        durationMs: Date.now() - startedAt,
      });
    } catch (error) {
      if (error instanceof BusyError) {
        res.setHeader('Retry-After', '15');
        res.status(429).json({ error: 'ตอนนี้คนใช้เยอะ กรุณารอสักครู่แล้วลองใหม่', retryAfterSec: 15, scope: 'global' });
        return;
      }
      const detail = error instanceof Error ? error.message : String(error);
      console.error(`[generate] ${targetModelKey}: ${detail}`);
      // รายละเอียดมีชื่อผู้ให้บริการจริง จึงบอกเฉพาะแอดมิน
      res.status(502).json({
        error: isAdmin ? detail : 'สร้างเสียงไม่สำเร็จ กรุณาลองใหม่อีกครั้ง หรือเปลี่ยนเสียง/รุ่น',
        durationMs: Date.now() - startedAt,
      });
    }
  });

  return app;
}
