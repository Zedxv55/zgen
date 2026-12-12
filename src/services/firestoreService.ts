import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { bumpUser } from './live';
import { isQuotaError } from './publicInfo';
import { parseStats } from './siteStats';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  ApiKeyRecord,
  GenerationRecord,
  SharedVoice,
  SystemConfig,
  TTSModel,
  UserProfile,
  UserRole,
  VoiceProfile,
} from '../types/studio';
import { DEFAULT_VERSIONS, generateSafeId, isAdminEmail, isVersionId, maskApiKey } from '../utils/studioLogic';

export async function fetchSystemConfig(): Promise<SystemConfig> {
  const path = 'system/config';
  try {
    const snap = await getDoc(doc(db, 'system', 'config'));
    if (snap.exists()) {
      return snap.data() as SystemConfig;
    }
    return { allowSignups: true, announcement: '' };
  } catch {
    return { allowSignups: true, announcement: '' };
  }
}

export async function saveSystemConfig(
  config: { allowSignups: boolean; announcement: string }
): Promise<void> {
  const path = 'system/config';
  try {
    // เอกสารนี้เปิดให้ทุกคนอ่าน จึงไม่เก็บอีเมลแอดมิน และต้องรักษาตัวเลขหน้าปก (siteStats) ไว้
    const old = (await getDoc(doc(db, 'system', 'config'))).data()?.updatedBy as string | undefined;
    await setDoc(doc(db, 'system', 'config'), {
      allowSignups: config.allowSignups,
      announcement: config.announcement.trim(),
      updatedAt: serverTimestamp(),
      updatedBy: parseStats(old) ? old : 'admin',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

const profileKey = (uid: string) => `zgen:profile:${uid}`;

function offlineProfile(u: User, admin: boolean): UserProfile {
  try {
    const saved = JSON.parse(localStorage.getItem(profileKey(u.uid)) || 'null') as UserProfile | null;
    if (saved?.uid === u.uid) return saved;
  } catch {
    // อ่านไม่ได้ ใช้ค่าตั้งต้น
  }
  const email = u.email || '';
  return {
    uid: u.uid,
    email,
    displayName: u.displayName || email.split('@')[0] || 'ผู้ใช้งาน',
    ...(u.photoURL ? { photoURL: u.photoURL } : {}),
    role: admin ? 'admin' : 'user',
    tokenBalance: 10000,
    unlimited: true,
    disabled: false,
    createdAt: null,
    updatedAt: null,
  };
}

export async function ensureUserProfile(firebaseUser: User): Promise<UserProfile> {
  const path = `users/${firebaseUser.uid}`;
  const email = firebaseUser.email || '';
  const isAdm = isAdminEmail(email);

  let snap;
  try {
    snap = await getDoc(doc(db, 'users', firebaseUser.uid));
  } catch (error) {
    // โควตาฐานข้อมูลเต็ม: ให้เข้าใช้ต่อได้ด้วยข้อมูลที่จำไว้ (เซิร์ฟเวอร์ยังตรวจตัวตนทุกครั้งที่สร้างเสียง)
    if (isQuotaError(error)) return offlineProfile(firebaseUser, isAdm);
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (snap.exists()) {
    const profile = snap.data() as UserProfile;
    if (profile.disabled && !isAdm) {
      throw new Error('บัญชีของคุณถูกปิดการใช้งาน กรุณาติดต่อผู้ดูแลระบบ');
    }
    const known = { ...profile, role: isAdm ? ('admin' as const) : profile.role };
    try {
      localStorage.setItem(profileKey(profile.uid), JSON.stringify({ ...known, createdAt: null, updatedAt: null }));
    } catch {
      // จำไม่ได้ก็ไม่เป็นไร
    }
    return known;
  }

  // Check if signups are allowed for new non-admin users
  const sysConfig = await fetchSystemConfig();
  if (!sysConfig.allowSignups && !isAdm) {
    throw new Error('ขณะนี้ระบบปิดรับสมาชิกใหม่ชั่วคราว');
  }

  const newProfile: Record<string, unknown> = {
    uid: firebaseUser.uid,
    email,
    displayName: firebaseUser.displayName || email.split('@')[0] || 'ผู้ใช้งาน',
    role: isAdm ? 'admin' : 'user',
    tokenBalance: 10000,
    unlimited: true,
    disabled: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (firebaseUser.photoURL) {
    newProfile.photoURL = firebaseUser.photoURL;
  }

  try {
    await setDoc(doc(db, 'users', firebaseUser.uid), newProfile);
    void bumpUser();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    ...(newProfile as unknown as UserProfile),
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

/** รุ่นที่ผู้ใช้เลือกได้ (zgen v1, zgen free, ...) ถ้าแอดมินยังไม่ได้ตั้งค่า ใช้ค่าเริ่มต้น */
export async function fetchEnabledModels(): Promise<TTSModel[]> {
  try {
    const q = query(collection(db, 'models'), where('enabled', '==', true), limit(50));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => d.data() as TTSModel).filter((m) => isVersionId(m.id));
    return items.length > 0 ? items.sort((a, b) => a.order - b.order) : DEFAULT_VERSIONS;
  } catch {
    return DEFAULT_VERSIONS;
  }
}

export async function fetchAllModels(): Promise<TTSModel[]> {
  const path = 'models';
  try {
    const q = query(collection(db, 'models'), limit(100));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => d.data() as TTSModel);
    return items.sort((a, b) => a.order - b.order);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveModel(model: Omit<TTSModel, 'updatedAt'>): Promise<void> {
  const path = `models/${model.id}`;
  try {
    await setDoc(doc(db, 'models', model.id), {
      ...model,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function setDefaultModel(targetModelId: string, allModels: TTSModel[]): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const m of allModels) {
      const nextDefault = m.id === targetModelId;
      if (m.isDefault !== nextDefault) {
        batch.update(doc(db, 'models', m.id), {
          isDefault: nextDefault,
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `models/${targetModelId}`);
  }
}

export async function deleteModel(modelId: string): Promise<void> {
  const path = `models/${modelId}`;
  try {
    await deleteDoc(doc(db, 'models', modelId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveGenerationRecord(params: {
  id: string;
  uid: string;
  userEmail?: string;
  modelId: string;
  modelName: string;
  text: string;
  voice: string;
  isCloned: boolean;
  chars: number;
  cost: number;
  status: 'success' | 'error';
  durationMs: number;
  error?: string;
}): Promise<GenerationRecord> {
  // เสียงไม่ขึ้นเซิร์ฟเวอร์ เก็บในเครื่องผู้ใช้ (services/localStore.ts) ที่นี่เก็บแค่ข้อความ
  const record: Record<string, unknown> = {
    id: params.id,
    uid: params.uid,
    userEmail: params.userEmail || '',
    modelId: params.modelId,
    modelName: params.modelName,
    text: params.text.slice(0, 50000),
    voice: params.voice || 'default',
    isCloned: params.isCloned,
    chars: params.chars,
    cost: params.cost,
    status: params.status,
    durationMs: params.durationMs,
    storagePath: '',
    createdAt: serverTimestamp(),
  };

  if (params.error) record.error = params.error.slice(0, 1000);

  try {
    const ref = doc(db, 'generations', params.id);
    await setDoc(ref, record).catch((err) => {
      // กฎชุดเก่ารับข้อความได้แค่ 10,000 ตัวอักษร
      if (params.text.length <= 10000) throw err;
      return setDoc(ref, { ...record, text: params.text.slice(0, 10000) });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `generations/${params.id}`);
  }

  if (params.status === 'success') await keepInHistory(params.uid, params).catch(() => {});

  return {
    ...(record as unknown as GenerationRecord),
    createdAt: new Date(),
  };
}

/**
 * ประวัติของแต่ละคนอยู่ใต้บัญชีของคนนั้น (users/{uid}/gens) อ่านแล้วไม่ต้องกวาดประวัติของทุกคน
 * ประวัติก่อนย้ายอ่านจาก generations ครั้งเดียว แล้วคัดลอกมาเก็บที่ใหม่
 */
const HISTORY = 30;
const gens = (uid: string) => collection(db, 'users', uid, 'gens');
const movedKey = (uid: string) => `zgen:histmoved:${uid}`;

async function keepInHistory(uid: string, g: Pick<GenerationRecord, 'id' | 'text' | 'voice' | 'modelName' | 'chars'> & { createdAt?: unknown }) {
  await setDoc(doc(db, 'users', uid, 'gens', g.id), {
    id: g.id,
    text: g.text.slice(0, 50000),
    voice: (g.voice || '').slice(0, 120),
    modelName: (g.modelName || '').slice(0, 120),
    chars: Math.max(0, Math.round(Number(g.chars) || 0)),
    createdAt: g.createdAt instanceof Timestamp ? g.createdAt : serverTimestamp(),
  });
}

export async function fetchUserGenerations(uid: string): Promise<GenerationRecord[]> {
  try {
    const snap = await getDocs(query(gens(uid), orderBy('createdAt', 'desc'), limit(HISTORY))).catch((err) => {
      // ฐานข้อมูลยังไม่ได้อัปเดตกฎ: อ่านแบบเดิมไปก่อน
      if (/permission/i.test(String((err as { code?: string })?.code || err))) return null;
      throw err;
    });
    if (!snap) {
      const old = await getDocs(query(collection(db, 'generations'), where('uid', '==', uid), orderBy('createdAt', 'desc'), limit(HISTORY)));
      return old.docs.map((d) => d.data() as GenerationRecord);
    }
    const mine = snap.docs.map((d) => ({ ...(d.data() as GenerationRecord), uid, status: 'success' as const }));
    if (localStorage.getItem(movedKey(uid))) return mine;
    // ครั้งแรก: ย้ายประวัติเก่ามา
    const old = await getDocs(query(collection(db, 'generations'), where('uid', '==', uid), orderBy('createdAt', 'desc'), limit(HISTORY)));
    const records = old.docs.map((d) => d.data() as GenerationRecord).filter((g) => g.status === 'success');
    const missing = records.filter((g) => !mine.some((m) => m.id === g.id));
    await Promise.all(missing.map((g) => keepInHistory(uid, g)));
    localStorage.setItem(movedKey(uid), '1');
    return [...mine, ...missing].sort((a, b) => ((b.createdAt as Timestamp)?.seconds || 0) - ((a.createdAt as Timestamp)?.seconds || 0)).slice(0, HISTORY);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'history');
  }
}

export async function deleteGenerationRecord(id: string, uid: string): Promise<void> {
  try {
    await Promise.all([deleteDoc(doc(db, 'users', uid, 'gens', id)), deleteDoc(doc(db, 'generations', id)).catch(() => {})]);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `history/${id}`);
  }
}

async function sha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function fetchUserApiKeys(uid: string): Promise<ApiKeyRecord[]> {
  const path = 'apiKeys';
  try {
    const q = query(
      collection(db, 'apiKeys'),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ApiKeyRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createUserApiKey(
  uid: string,
  name: string
): Promise<{ record: ApiKeyRecord; rawKey: string }> {
  const randomBytes = new Uint8Array(24);
  crypto.getRandomValues(randomBytes);
  const secretHex = Array.from(randomBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const rawKey = `sk_studio_${secretHex}`;
  const keyHash = await sha256Hex(rawKey);
  const keyPrefix = maskApiKey(rawKey);
  const id = generateSafeId('key');

  const payload = {
    id,
    uid,
    name: name.trim(),
    keyHash,
    keyPrefix,
    revoked: false,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'apiKeys', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `apiKeys/${id}`);
  }

  return {
    rawKey,
    record: {
      ...payload,
      createdAt: new Date(),
    },
  };
}

/** เปิดให้เซิร์ฟเวอร์ตรวจคีย์ได้ คืน false ถ้าฐานข้อมูลยังไม่ได้อัปเดตกฎ */
export async function activateApiKeys(keys: ApiKeyRecord[]): Promise<boolean> {
  try {
    await Promise.all(
      keys
        .filter((k) => !k.revoked && !localStorage.getItem(`zgen:key:${k.id}`))
        .map((k) => setDoc(doc(db, 'keyLookup', k.keyHash), { uid: k.uid, keyId: k.id, createdAt: serverTimestamp() }).then(() => localStorage.setItem(`zgen:key:${k.id}`, '1')))
    );
    return true;
  } catch {
    return false;
  }
}

export async function toggleApiKeyRevoked(id: string, revoked: boolean): Promise<void> {
  const path = `apiKeys/${id}`;
  try {
    await updateDoc(doc(db, 'apiKeys', id), { revoked });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserApiKey(id: string): Promise<void> {
  const path = `apiKeys/${id}`;
  try {
    await deleteDoc(doc(db, 'apiKeys', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Admin Queries ---
export function formatThaiDate(value: unknown): string {
  if (!value) return '-';
  let date: Date | null = null;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'object' && value !== null && 'toDate' in value) {
    date = (value as { toDate: () => Date }).toDate();
  } else if (typeof value === 'string' || typeof value === 'number') {
    date = new Date(value);
  }
  if (!date || Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('th-TH', {
    day: '2-digit',
    month: 'short',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export type { UserRole };


