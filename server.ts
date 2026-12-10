import express from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import {
  buildOpenRouterSpeechBody,
  calculateGenerationCost,
  extractOpenRouterMessage,
  checkSlidingWindowRateLimit,
  countChars,
  DEFAULT_MODELS,
  GLOBAL_RATE_LIMIT_PER_MIN,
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
} from './src/utils/studioLogic';

dotenv.config();

const PORT = 3000;
const OPENROUTER_SPEECH_URL = 'https://openrouter.ai/api/v1/audio/speech';

// Load firebase-applet-config.json safely
const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig = fs.existsSync(firebaseConfigPath)
  ? JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8'))
  : { projectId: '', firestoreDatabaseId: '(default)' };

if (firebaseConfig.projectId && firebaseConfig.projectId !== 'remixed-project-id') {
  if (!getApps().length) {
    initializeApp({ projectId: firebaseConfig.projectId });
  } else {
    getApp();
  }
}

// In-memory rate limit tracking for preview server (10 req/min/user)
const userRateLimitBuckets = new Map<string, number[]>();
// ลิมิตรวมทั้งเว็บ (ทุกคนรวมกัน)
let globalRateLimitBucket: number[] = [];

class NonRetryableError extends Error {}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// จำว่าโมเดลไหนส่งได้แค่ PCM (เช่น HeyGen) จะได้ไม่ต้องลอง mp3 ก่อนทุกครั้ง
const pcmOnlyModels = new Set<string>();

async function callOpenRouterTTS(params: {
  openrouterModelId: string;
  text: string;
  voice?: string;
  referenceAudioDataUrl?: string;
  referenceText?: string;
}): Promise<{ buffer: Buffer; attempts: number; mimeType: string }> {
  const apiKey = cleanApiKey(process.env.OPENROUTER_API_KEY);
  if (!apiKey) {
    throw new Error('ยังไม่ได้ตั้งค่า OPENROUTER_API_KEY ใน Secrets ของระบบ');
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
  | { type: 'apiKey'; keyHash: string; rawKey: string }
  | null
> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  if (token.startsWith('sk_studio_')) {
    const keyHash = crypto.createHash('sha256').update(token).digest('hex');
    return { type: 'apiKey', keyHash, rawKey: token };
  }

  try {
    const decoded = await getAuth().verifyIdToken(token);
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

// Helper to query Firestore REST API using caller's Firebase ID Token (respects firestore.rules!)
async function firestoreRestGetDoc(collectionPath: string, docId: string, idToken: string) {
  const projectId = firebaseConfig.projectId;
  const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents/${collectionPath}/${docId}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!res.ok) return null;
  return res.json();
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      hasOpenRouterKey: Boolean(cleanApiKey(process.env.OPENROUTER_API_KEY)),
    });
  });

  // GET /api/admin/key-status — แอดมินตรวจว่า OpenRouter ยอมรับคีย์ที่ตั้งไว้ไหม (ไม่ส่งคีย์ออกไป)
  app.get('/api/admin/key-status', async (req, res) => {
    const authResult = await verifyBearerToken(req.headers.authorization);
    if (!authResult || authResult.type !== 'firebase' || !authResult.emailVerified || !isAdminEmail(authResult.email)) {
      res.status(403).json({ error: 'เฉพาะผู้ดูแลระบบเท่านั้น' });
      return;
    }
    const key = cleanApiKey(process.env.OPENROUTER_API_KEY);
    if (!key) {
      res.json({ hasKey: false, valid: false, message: 'ยังไม่ได้ตั้งค่า OPENROUTER_API_KEY ใน Secrets' });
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

    // If Firebase ID Token, fetch enabled models via Firestore REST API
    if (authResult.type === 'firebase') {
      try {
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
              from: [{ collectionId: 'models' }],
              where: {
                fieldFilter: {
                  field: { fieldPath: 'enabled' },
                  op: 'EQUAL',
                  value: { booleanValue: true },
                },
              },
            },
          }),
        });
        if (qRes.ok) {
          const rows = (await qRes.json()) as Array<{ document?: { fields?: Record<string, Record<string, unknown>> } }>;
          const models = rows
            .map((r) => parseFirestoreDoc(r.document || null))
            .filter(Boolean)
            .sort((a, b) => Number(a!.order ?? 0) - Number(b!.order ?? 0));
          if (models.length > 0) {
            res.json({ models });
            return;
          }
        }
      } catch {
        // Fallback to defaults if Firestore has not been seeded yet
      }
    }

    res.json({ models: DEFAULT_MODELS });
  });

  // GET /api/me
  app.get('/api/me', async (req, res) => {
    const authResult = await verifyBearerToken(req.headers.authorization);
    if (!authResult) {
      res.status(401).json({ error: 'กรุณายืนยันตัวตนด้วย Bearer Token หรือ API Key' });
      return;
    }
    if (authResult.type === 'apiKey') {
      res.status(501).json({
        error: 'การเรียกด้วย API Key โดยตรงสำหรับ /api/me ต้องใช้งานผ่าน Firebase Cloud Functions ที่ deploy แล้ว (ดูคู่มือใน README.md)',
      });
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
      res.status(501).json({
        error: 'การเรียกด้วย API Key โดยตรงสำหรับ /api/history ต้องใช้งานผ่าน Firebase Cloud Functions ที่ deploy แล้ว',
      });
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

    if (authResult.type === 'apiKey') {
      res.status(501).json({
        error: 'การใช้ API Key ภายนอก (sk_studio_...) รองรับเต็มรูปแบบบน Firebase Cloud Functions ที่ deploy แล้ว โปรดตั้งค่า VITE_FUNCTIONS_BASE_URL หรือเรียก Endpoint ของ Cloud Functions',
      });
      return;
    }

    if (!authResult.emailVerified) {
      res.status(403).json({ error: 'กรุณายืนยันอีเมลก่อนใช้งาน' });
      return;
    }

    const {
      modelId,
      model,
      text,
      voice,
      referenceAudioBase64,
      referenceText,
      isAdminTest,
    } = req.body || {};

    if (typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'กรุณาพิมพ์ข้อความที่ต้องการสร้างเสียง' });
      return;
    }

    // Rate limit: ต่อผู้ใช้ 10 ครั้ง/นาที และรวมทั้งเว็บ 10 ครั้ง/นาที
    // เช็กทั้งสองก่อน แล้วค่อยนับ เพื่อไม่ให้คำขอที่ถูกปฏิเสธไปกินโควตา
    const now = Date.now();
    const userCheck = checkSlidingWindowRateLimit(userRateLimitBuckets.get(authResult.uid) || [], now);
    const globalCheck = checkSlidingWindowRateLimit(globalRateLimitBucket, now, GLOBAL_RATE_LIMIT_PER_MIN);
    if (!userCheck.allowed || !globalCheck.allowed) {
      const scope = !userCheck.allowed ? 'user' : 'global';
      const retryAfterSec = Math.max(userCheck.retryAfterSec, globalCheck.retryAfterSec);
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({ error: rateLimitMessageThai(scope, retryAfterSec), retryAfterSec, scope });
      return;
    }
    userRateLimitBuckets.set(authResult.uid, userCheck.updatedTimestamps);
    globalRateLimitBucket = globalCheck.updatedTimestamps;

    // Verify user profile status from Firestore REST (disabled, unlimited, tokenBalance)
    const userDoc = parseFirestoreDoc(await firestoreRestGetDoc('users', authResult.uid, authResult.idToken));
    if (userDoc?.disabled === true) {
      res.status(403).json({ error: 'บัญชีของคุณถูกระงับการใช้งานชั่วคราว' });
      return;
    }

    // Resolve model from Firestore (or default catalog)
    const targetModelKey = String(modelId || model || '');
    let modelDoc = targetModelKey
      ? parseFirestoreDoc(await firestoreRestGetDoc('models', targetModelKey, authResult.idToken))
      : null;

    if (!modelDoc) {
      const fallback = DEFAULT_MODELS.find(
        (m) => m.id === targetModelKey || m.openrouterModelId === targetModelKey
      ) || DEFAULT_MODELS[0];
      modelDoc = fallback as unknown as Record<string, unknown>;
    }

    const openrouterModelId = String(modelDoc.openrouterModelId || '');
    const maxChars = Number(modelDoc.maxChars || 2000);
    const costPerChar = Number(modelDoc.costPerChar || 0);
    const enabled = Boolean(modelDoc.enabled ?? true);
    const supportsCloning = Boolean(modelDoc.supportsCloning ?? true);

    if (isAdminTest && !isAdminEmail(authResult.email)) {
      res.status(403).json({ error: 'เฉพาะผู้ดูแลระบบเท่านั้นที่สามารถทดสอบโมเดลได้' });
      return;
    }

    if (!enabled && !isAdminEmail(authResult.email)) {
      res.status(400).json({ error: 'โมเดลนี้ถูกปิดใช้งานชั่วคราว' });
      return;
    }

    const chars = countChars(text.trim());
    if (chars > maxChars) {
      res.status(400).json({ error: `ข้อความยาวเกินกำหนด (${chars}/${maxChars} ตัวอักษร)` });
      return;
    }

    if (referenceAudioBase64 && !supportsCloning) {
      res.status(400).json({ error: 'โมเดลที่เลือกไม่รองรับการโคลนเสียง' });
      return;
    }

    const unlimited = userDoc ? Boolean(userDoc.unlimited) : true;
    const tokenBalance = userDoc ? Number(userDoc.tokenBalance || 0) : 10000;
    const cost = calculateGenerationCost(chars, costPerChar, unlimited);

    if (!unlimited && tokenBalance < cost) {
      res.status(402).json({
        error: `โทเค็นไม่เพียงพอ (ต้องใช้ ${cost} โทเค็น คงเหลือ ${tokenBalance} โทเค็น)`,
      });
      return;
    }

    const startedAt = Date.now();
    try {
      const { buffer, attempts, mimeType } = await callOpenRouterTTS({
        openrouterModelId,
        text: text.trim(),
        voice: typeof voice === 'string' ? voice : undefined,
        referenceAudioDataUrl: typeof referenceAudioBase64 === 'string' ? referenceAudioBase64 : undefined,
        referenceText: typeof referenceText === 'string' ? referenceText : undefined,
      });

      const durationMs = Date.now() - startedAt;
      const audioBase64 = buffer.toString('base64');

      res.json({
        id: `gen_${Date.now().toString(36)}`,
        audioBase64,
        mimeType,
        byteLength: buffer.byteLength,
        chars,
        cost,
        durationMs,
        attempts,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'ไม่สามารถสร้างเสียงได้ในขณะนี้';
      res.status(502).json({
        error: message,
        durationMs: Date.now() - startedAt,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
