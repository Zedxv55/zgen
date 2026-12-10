import * as crypto from 'crypto';
import cors from 'cors';
import express, { Request, Response, NextFunction } from 'express';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { generateSpeechWithRetry } from './openrouter';
import { enforceRateLimit } from './rateLimit';
import { BUILTIN_VOICE_SCRIPT, BUILTIN_VOICES, isAdminEmail, TTSModelDoc, UserDoc } from './types';

const OPENROUTER_API_KEY = defineSecret('OPENROUTER_API_KEY');

if (!getApps().length) {
  initializeApp();
}

const DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID || 'ai-studio-7991f0e0-a52b-456d-a470-749265e56f1e';
const db = DATABASE_ID && DATABASE_ID !== '(default)'
  ? getFirestore(DATABASE_ID)
  : getFirestore();

interface AuthenticatedRequest extends Request {
  authUser?: UserDoc & { emailVerified: boolean; authMethod: 'apiKey' | 'firebase' };
}

async function authenticateRequest(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'กรุณาระบุ Authorization: Bearer <API Key หรือ Token>' });
    return;
  }

  const token = header.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Token ไม่ถูกต้อง' });
    return;
  }

  try {
    let uid = '';
    let emailVerified = false;
    let authMethod: 'apiKey' | 'firebase' = 'firebase';

    if (token.startsWith('sk_studio_')) {
      authMethod = 'apiKey';
      const keyHash = crypto.createHash('sha256').update(token).digest('hex');
      const keySnap = await db
        .collection('apiKeys')
        .where('keyHash', '==', keyHash)
        .where('revoked', '==', false)
        .limit(1)
        .get();

      if (keySnap.empty) {
        res.status(401).json({ error: 'API Key ไม่ถูกต้องหรือถูกยกเลิกแล้ว' });
        return;
      }
      uid = String(keySnap.docs[0].data().uid);
      emailVerified = true;
    } else {
      const decoded = await getAuth().verifyIdToken(token);
      uid = decoded.uid;
      emailVerified = Boolean(decoded.email_verified);
    }

    const userSnap = await db.collection('users').doc(uid).get();
    if (!userSnap.exists) {
      res.status(404).json({ error: 'ไม่พบบัญชีผู้ใช้ในระบบ' });
      return;
    }

    const userData = userSnap.data() as UserDoc;
    if (userData.disabled) {
      res.status(403).json({ error: 'บัญชีผู้ใช้ถูกปิดการใช้งาน' });
      return;
    }

    req.authUser = { ...userData, uid, emailVerified, authMethod };
    next();
  } catch {
    res.status(401).json({ error: 'การยืนยันตัวตนล้มเหลว' });
  }
}

const app = express();
app.use(cors({ origin: true }));
app.use(express.json({ limit: '25mb' }));

// GET /api/models — Enabled models with voices
app.get('/api/models', authenticateRequest, async (_req: AuthenticatedRequest, res: Response) => {
  const snap = await db
    .collection('models')
    .where('enabled', '==', true)
    .orderBy('order', 'asc')
    .get();

  const models = snap.docs.map((d) => d.data());
  res.json({ models });
});

// GET /api/voices — คลังเสียงกลางที่เปิดใช้ (ใช้ id ส่งเป็น sharedVoiceId ตอนเจน)
app.get('/api/voices', authenticateRequest, async (_req: AuthenticatedRequest, res: Response) => {
  const snap = await db.collection('sharedVoices').where('enabled', '==', true).get();
  const voices = snap.docs
    .map((d) => d.data())
    .sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0))
    .map((v) => ({ id: v.id, name: v.name, description: v.description, durationSec: v.durationSec }));
  const builtins = BUILTIN_VOICES.map((v) => ({ id: v.id, name: v.name, description: v.description }));
  res.json({ voices: [...builtins, ...voices] });
});

// GET /api/me — Authenticated user profile and token balance
app.get('/api/me', authenticateRequest, async (req: AuthenticatedRequest, res: Response) => {
  const u = req.authUser!;
  res.json({
    uid: u.uid,
    email: u.email,
    displayName: u.displayName,
    role: isAdminEmail(u.email) ? 'admin' : u.role,
    unlimited: u.unlimited,
    tokenBalance: u.tokenBalance,
    disabled: u.disabled,
  });
});

// GET /api/history — Recent generation history for current user
app.get('/api/history', authenticateRequest, async (req: AuthenticatedRequest, res: Response) => {
  const u = req.authUser!;
  const snap = await db
    .collection('generations')
    .where('uid', '==', u.uid)
    .orderBy('createdAt', 'desc')
    .limit(50)
    .get();

  const history = snap.docs.map((d) => d.data());
  res.json({ history });
});

// POST /api/generate — Generate TTS audio (supports standard voice and voice cloning)
app.post('/api/generate', authenticateRequest, async (req: AuthenticatedRequest, res: Response) => {
  const u = req.authUser!;
  const rateCheck = await enforceRateLimit(db, u.uid);
  if (!rateCheck.allowed) {
    const sec = rateCheck.retryAfterSec;
    res.setHeader('Retry-After', String(sec));
    res.status(429).json({
      error:
        rateCheck.scope === 'global'
          ? `ติดลิมิต: ตอนนี้มีการเจนเสียงพร้อมกันครบ 10 ครั้งในนาทีนี้แล้ว กรุณารออีก ${sec} วินาที แล้วค่อยเจนต่อ`
          : `ติดลิมิต: คุณเจนครบ 10 ครั้งในนาทีนี้แล้ว กรุณารออีก ${sec} วินาที แล้วค่อยเจนต่อ`,
      retryAfterSec: sec,
      scope: rateCheck.scope,
    });
    return;
  }

  const {
    model,
    modelId,
    text,
    voice,
    voiceProfileId,
    sharedVoiceId,
    referenceAudioBase64,
    referenceText,
    returnBase64,
  } = req.body || {};

  if (typeof text !== 'string' || !text.trim()) {
    res.status(400).json({ error: 'กรุณาระบุข้อความ (text)' });
    return;
  }

  const trimmedText = text.trim();
  const chars = Array.from(trimmedText).length;
  const targetModelKey = String(modelId || model || '').trim();

  let modelSnap = targetModelKey
    ? await db.collection('models').doc(targetModelKey).get()
    : null;

  if (!modelSnap || !modelSnap.exists) {
    const byOpenRouterId = targetModelKey
      ? await db
          .collection('models')
          .where('openrouterModelId', '==', targetModelKey)
          .limit(1)
          .get()
      : await db.collection('models').where('isDefault', '==', true).limit(1).get();
    if (!byOpenRouterId.empty) {
      modelSnap = byOpenRouterId.docs[0];
    }
  }

  if (!modelSnap || !modelSnap.exists) {
    res.status(404).json({ error: 'ไม่พบโมเดลที่ระบุ' });
    return;
  }

  const modelDoc = modelSnap.data() as TTSModelDoc;
  if (!modelDoc.enabled && !isAdminEmail(u.email)) {
    res.status(400).json({ error: 'โมเดลนี้ปิดใช้งานอยู่' });
    return;
  }

  if (chars > modelDoc.maxChars) {
    res.status(400).json({ error: `ข้อความยาวเกินกำหนด (${chars}/${modelDoc.maxChars} ตัวอักษร)` });
    return;
  }

  // Resolve reference audio from voiceProfileId or direct referenceAudioBase64
  let resolvedRefBase64 = typeof referenceAudioBase64 === 'string' ? referenceAudioBase64 : '';
  let resolvedRefText = typeof referenceText === 'string' ? referenceText : '';

  if (voiceProfileId && typeof voiceProfileId === 'string' && !resolvedRefBase64) {
    const vpSnap = await db.collection('voiceProfiles').doc(voiceProfileId).get();
    if (!vpSnap.exists || vpSnap.data()?.uid !== u.uid) {
      res.status(404).json({ error: 'ไม่พบโปรไฟล์เสียงต้นแบบที่ระบุ' });
      return;
    }
    const vp = vpSnap.data()!;
    resolvedRefText = resolvedRefText || String(vp.referenceText || '');
    const storagePath = String(vp.storagePath);
    const [fileBytes] = await getStorage().bucket().file(storagePath).download();
    const mime = String(vp.mimeType || 'audio/wav');
    resolvedRefBase64 = `data:${mime};base64,${fileBytes.toString('base64')}`;
  }

  // เสียงเริ่มต้นของ zgen: ถ้าโมเดลมีเสียงนี้ในตัว (HeyGen) ใช้ตรงๆ ไม่งั้นโคลนจากไฟล์บน Hosting
  let resolvedVoice = typeof voice === 'string' ? voice : undefined;
  const builtin =
    typeof sharedVoiceId === 'string' ? BUILTIN_VOICES.find((b) => b.id === sharedVoiceId) : undefined;
  if (builtin && !resolvedRefBase64) {
    if (builtin.nativeVoiceId && (modelDoc.voices || []).some((v) => v.voiceId === builtin.nativeVoiceId)) {
      resolvedVoice = builtin.nativeVoiceId;
    } else {
      const origin = `${req.protocol}://${req.get('host')}`;
      const fileRes = await fetch(`${origin}/voices/${builtin.file || builtin.nativeVoiceId}.mp3`);
      if (!fileRes.ok) {
        res.status(502).json({ error: 'โหลดไฟล์เสียงเริ่มต้นไม่สำเร็จ' });
        return;
      }
      const bytes = Buffer.from(await fileRes.arrayBuffer());
      resolvedRefBase64 = `data:audio/mpeg;base64,${bytes.toString('base64')}`;
      resolvedRefText = resolvedRefText || (builtin.referenceText ?? BUILTIN_VOICE_SCRIPT);
    }
  }

  // เสียงจากคลังกลาง (แอดมินเพิ่มไว้ ทุกคนใช้ได้)
  if (sharedVoiceId && typeof sharedVoiceId === 'string' && !builtin && !resolvedRefBase64) {
    const svSnap = await db.collection('sharedVoices').doc(sharedVoiceId).get();
    if (!svSnap.exists || svSnap.data()?.enabled !== true) {
      res.status(404).json({ error: 'ไม่พบเสียงในคลังที่ระบุ ดูรายการได้ที่ GET /api/voices' });
      return;
    }
    const sv = svSnap.data()!;
    resolvedRefText = resolvedRefText || String(sv.referenceText || '');
    const [fileBytes] = await getStorage().bucket().file(String(sv.storagePath)).download();
    resolvedRefBase64 = `data:${String(sv.mimeType || 'audio/wav')};base64,${fileBytes.toString('base64')}`;
  }

  const isCloned = Boolean(resolvedRefBase64);
  if (isCloned && !modelDoc.supportsCloning) {
    res.status(400).json({ error: 'โมเดลที่เลือกไม่รองรับการโคลนเสียง' });
    return;
  }

  const cost = u.unlimited || modelDoc.costPerChar <= 0 ? 0 : Math.ceil(chars * modelDoc.costPerChar);
  if (!u.unlimited && u.tokenBalance < cost) {
    res.status(402).json({
      error: `โทเค็นไม่เพียงพอ (ต้องใช้ ${cost} โทเค็น คงเหลือ ${u.tokenBalance})`,
    });
    return;
  }

  const genId = `gen_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
  let storagePath = `generations/${u.uid}/${genId}.mp3`;
  const startedAt = Date.now();

  try {
    const { buffer, mimeType } = await generateSpeechWithRetry({
      apiKey: OPENROUTER_API_KEY.value(),
      openrouterModelId: modelDoc.openrouterModelId,
      text: trimmedText,
      voice: resolvedVoice,
      referenceAudioBase64: resolvedRefBase64 || undefined,
      referenceText: resolvedRefText || undefined,
    });

    if (mimeType === 'audio/wav') storagePath = storagePath.replace(/\.mp3$/, '.wav');
    const bucket = getStorage().bucket();
    const file = bucket.file(storagePath);
    const downloadToken = crypto.randomUUID();
    await file.save(buffer, {
      metadata: {
        contentType: mimeType,
        metadata: { firebaseStorageDownloadTokens: downloadToken },
      },
    });

    const audioUrl = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(
      storagePath
    )}?alt=media&token=${downloadToken}`;
    const durationMs = Date.now() - startedAt;

    await db.runTransaction(async (tx) => {
      if (!u.unlimited && cost > 0) {
        const userRef = db.collection('users').doc(u.uid);
        const freshUser = await tx.get(userRef);
        const freshBal = Number(freshUser.data()?.tokenBalance || 0);
        if (freshBal < cost) {
          throw new Error('โทเค็นไม่เพียงพอ');
        }
        tx.update(userRef, {
          tokenBalance: freshBal - cost,
          updatedAt: FieldValue.serverTimestamp(),
        });
      }

      tx.set(db.collection('generations').doc(genId), {
        id: genId,
        uid: u.uid,
        userEmail: u.email,
        modelId: modelDoc.id,
        modelName: modelDoc.displayName,
        text: trimmedText,
        voice: isCloned ? 'cloned' : String(voice || 'default'),
        isCloned,
        chars,
        cost,
        status: 'success',
        durationMs,
        storagePath,
        audioUrl,
        createdAt: FieldValue.serverTimestamp(),
      });
    });

    res.json({
      id: genId,
      audioUrl,
      chars,
      cost,
      mimeType,
      ...(returnBase64 ? { audioBase64: buffer.toString('base64') } : {}),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'ไม่สามารถสร้างเสียงได้';
    const durationMs = Date.now() - startedAt;
    await db.collection('generations').doc(genId).set({
      id: genId,
      uid: u.uid,
      userEmail: u.email,
      modelId: modelDoc.id,
      modelName: modelDoc.displayName,
      text: trimmedText,
      voice: isCloned ? 'cloned' : String(voice || 'default'),
      isCloned,
      chars,
      cost: 0,
      status: 'error',
      durationMs,
      storagePath: '',
      error: message,
      createdAt: FieldValue.serverTimestamp(),
    });
    res.status(502).json({ error: message });
  }
});

// POST /api/admin/test-model — Admin-only test generation
app.post('/api/admin/test-model', authenticateRequest, async (req: AuthenticatedRequest, res: Response) => {
  const u = req.authUser!;
  if (!u.emailVerified || !isAdminEmail(u.email)) {
    res.status(403).json({ error: 'เฉพาะผู้ดูแลระบบเท่านั้น' });
    return;
  }

  const { openrouterModelId, text } = req.body || {};
  const sampleText = typeof text === 'string' && text.trim()
    ? text.trim()
    : 'สวัสดีครับ นี่คือการทดสอบเสียงจากzgen';

  try {
    const { buffer, mimeType } = await generateSpeechWithRetry({
      apiKey: OPENROUTER_API_KEY.value(),
      openrouterModelId: String(openrouterModelId),
      text: sampleText,
    });
    res.json({
      audioBase64: buffer.toString('base64'),
      mimeType,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'ทดสอบโมเดลไม่สำเร็จ';
    res.status(502).json({ error: message });
  }
});

// POST /api/admin/reset-all-tokens — Admin-only bulk token reset
app.post('/api/admin/reset-all-tokens', authenticateRequest, async (req: AuthenticatedRequest, res: Response) => {
  const u = req.authUser!;
  if (!u.emailVerified || !isAdminEmail(u.email)) {
    res.status(403).json({ error: 'เฉพาะผู้ดูแลระบบเท่านั้น' });
    return;
  }

  const targetBalance = Number(req.body?.tokenBalance ?? 10000);
  if (!Number.isFinite(targetBalance) || targetBalance < 0) {
    res.status(400).json({ error: 'จำนวนโทเค็นไม่ถูกต้อง' });
    return;
  }

  const snap = await db.collection('users').get();
  const batch = db.batch();
  snap.docs.forEach((docSnap) => {
    batch.update(docSnap.ref, {
      tokenBalance: targetBalance,
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
  await batch.commit();
  res.json({ updatedCount: snap.size, tokenBalance: targetBalance });
});

export const api = onRequest(
  {
    region: 'asia-southeast1',
    secrets: [OPENROUTER_API_KEY],
    timeoutSeconds: 120,
    memory: '512MiB',
  },
  app
);
