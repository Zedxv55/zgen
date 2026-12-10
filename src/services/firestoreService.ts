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
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, handleFirestoreError, OperationType, storage } from '../lib/firebase';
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
import { DEFAULT_MODELS, generateSafeId, isAdminEmail, LEGACY_MODEL_NOTES, maskApiKey } from '../utils/studioLogic';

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
  config: { allowSignups: boolean; announcement: string },
  adminEmail: string
): Promise<void> {
  const path = 'system/config';
  try {
    await setDoc(doc(db, 'system', 'config'), {
      allowSignups: config.allowSignups,
      announcement: config.announcement.trim(),
      updatedAt: serverTimestamp(),
      updatedBy: adminEmail,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function ensureUserProfile(firebaseUser: User): Promise<UserProfile> {
  const path = `users/${firebaseUser.uid}`;
  const email = firebaseUser.email || '';
  const isAdm = isAdminEmail(email);

  let snap;
  try {
    snap = await getDoc(doc(db, 'users', firebaseUser.uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (snap.exists()) {
    const profile = snap.data() as UserProfile;
    if (profile.disabled && !isAdm) {
      throw new Error('บัญชีของคุณถูกปิดการใช้งาน กรุณาติดต่อผู้ดูแลระบบ');
    }
    return {
      ...profile,
      role: isAdm ? 'admin' : profile.role,
    };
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
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    ...(newProfile as unknown as UserProfile),
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

export async function seedDefaultModelsIfEmpty(adminEmail?: string | null): Promise<TTSModel[]> {
  if (!isAdminEmail(adminEmail)) {
    return DEFAULT_MODELS;
  }

  try {
    const existing = await getDocs(query(collection(db, 'models'), limit(1)));
    if (!existing.empty) {
      // อัปเดตโมเดลที่สร้างไว้ก่อนหน้า: เติมรายการเสียงที่ยังว่าง (เช่น HeyGen 24 เสียง)
      const all = await fetchAllModels();
      const patches = all.flatMap((m) => {
        const def = DEFAULT_MODELS.find((d) => d.openrouterModelId === m.openrouterModelId);
        const patch: Partial<TTSModel> = {};
        if (def && def.voices.length > 0 && (!m.voices || m.voices.length === 0)) patch.voices = def.voices;
        if (LEGACY_MODEL_NOTES[m.note]) patch.note = LEGACY_MODEL_NOTES[m.note];
        return Object.keys(patch).length > 0 ? [{ id: m.id, patch }] : [];
      });
      if (patches.length > 0) {
        const patchBatch = writeBatch(db);
        for (const p of patches) {
          patchBatch.update(doc(db, 'models', p.id), { ...p.patch, updatedAt: serverTimestamp() });
        }
        await patchBatch.commit();
        return fetchAllModels();
      }
      return all;
    }

    const batch = writeBatch(db);
    for (const m of DEFAULT_MODELS) {
      batch.set(doc(db, 'models', m.id), {
        ...m,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return fetchAllModels();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'models');
  }
}

export async function fetchEnabledModels(): Promise<TTSModel[]> {
  const path = 'models';
  try {
    const q = query(collection(db, 'models'), where('enabled', '==', true), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) {
      return DEFAULT_MODELS.filter((m) => m.enabled);
    }
    const items = snap.docs.map((d) => d.data() as TTSModel);
    return items.sort((a, b) => a.order - b.order);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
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

export async function fetchVoiceProfiles(uid: string): Promise<VoiceProfile[]> {
  const path = 'voiceProfiles';
  try {
    const q = query(
      collection(db, 'voiceProfiles'),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as VoiceProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createVoiceProfile(params: {
  uid: string;
  name: string;
  referenceText: string;
  audioBlob: Blob;
  durationSec: number;
  mimeType: string;
}): Promise<VoiceProfile> {
  const id = generateSafeId('vp');
  const ext = params.mimeType.includes('mpeg') ? 'mp3' : 'wav';
  const storagePath = `voiceProfiles/${params.uid}/${id}.${ext}`;
  const storageRef = ref(storage, storagePath);

  await uploadBytes(storageRef, params.audioBlob, { contentType: params.mimeType });
  const audioUrl = await getDownloadURL(storageRef);

  const payload = {
    id,
    uid: params.uid,
    name: params.name.trim(),
    referenceText: params.referenceText.trim(),
    storagePath,
    audioUrl,
    durationSec: Number(params.durationSec.toFixed(1)),
    mimeType: params.mimeType,
    consentConfirmed: true,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'voiceProfiles', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `voiceProfiles/${id}`);
  }

  return {
    ...payload,
    createdAt: new Date(),
  };
}

export async function deleteVoiceProfile(id: string, storagePath: string): Promise<void> {
  try {
    if (storagePath) {
      await deleteObject(ref(storage, storagePath)).catch(() => {});
    }
    await deleteDoc(doc(db, 'voiceProfiles', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `voiceProfiles/${id}`);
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
  audioBlob?: Blob;
  error?: string;
}): Promise<GenerationRecord> {
  let storagePath = '';
  let audioUrl = '';

  if (params.status === 'success' && params.audioBlob) {
    const isWav = params.audioBlob.type.includes('wav');
    storagePath = `generations/${params.uid}/${params.id}.${isWav ? 'wav' : 'mp3'}`;
    try {
      const storageRef = ref(storage, storagePath);
      await uploadBytes(storageRef, params.audioBlob, { contentType: isWav ? 'audio/wav' : 'audio/mpeg' });
      audioUrl = await getDownloadURL(storageRef);
    } catch {
      // Fallback if Storage CORS or bucket permissions are restricted in preview
      storagePath = '';
    }
  }

  const record: Record<string, unknown> = {
    id: params.id,
    uid: params.uid,
    userEmail: params.userEmail || '',
    modelId: params.modelId,
    modelName: params.modelName,
    text: params.text.slice(0, 10000),
    voice: params.voice || 'default',
    isCloned: params.isCloned,
    chars: params.chars,
    cost: params.cost,
    status: params.status,
    durationMs: params.durationMs,
    storagePath,
    createdAt: serverTimestamp(),
  };

  if (audioUrl) record.audioUrl = audioUrl;
  if (params.error) record.error = params.error.slice(0, 1000);

  try {
    await setDoc(doc(db, 'generations', params.id), record);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `generations/${params.id}`);
  }

  return {
    ...(record as unknown as GenerationRecord),
    createdAt: new Date(),
  };
}

export async function fetchUserGenerations(uid: string): Promise<GenerationRecord[]> {
  const path = 'generations';
  try {
    const q = query(
      collection(db, 'generations'),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as GenerationRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteGenerationRecord(id: string, storagePath: string): Promise<void> {
  try {
    if (storagePath) {
      await deleteObject(ref(storage, storagePath)).catch(() => {});
    }
    await deleteDoc(doc(db, 'generations', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `generations/${id}`);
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
export async function fetchAllUsersAdmin(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(200)));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateUserAdminFields(
  uid: string,
  patch: Partial<Pick<UserProfile, 'role' | 'disabled' | 'unlimited' | 'tokenBalance'>>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resetAllUsersTokensAdmin(newBalance: number): Promise<number> {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(500)));
    const batch = writeBatch(db);
    snap.docs.forEach((d) => {
      batch.update(d.ref, {
        tokenBalance: newBalance,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
    return snap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchRecentGenerationsAdmin(): Promise<GenerationRecord[]> {
  const path = 'generations';
  try {
    const q = query(collection(db, 'generations'), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as GenerationRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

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

// ---------------------------------------------------------------------------
// คลังเสียงกลาง (sharedVoices): แอดมินเพิ่ม ผู้ใช้ทุกคนเลือกใช้ได้
// ---------------------------------------------------------------------------

export async function fetchSharedVoices(includeDisabled = false): Promise<SharedVoice[]> {
  const path = 'sharedVoices';
  try {
    const q = includeDisabled
      ? query(collection(db, 'sharedVoices'))
      : query(collection(db, 'sharedVoices'), where('enabled', '==', true));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as SharedVoice)
      .sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));
  } catch (error) {
    // ถ้ายังไม่ได้อัปเดต firestore.rules ใน Firebase ผู้ใช้ทั่วไปจะอ่านคลังไม่ได้:
    // แค่ไม่แสดงเสียงที่แอดมินเพิ่ม (เสียงเริ่มต้นยังใช้ได้) ไม่ต้องขึ้น error ในคอนโซล
    if (!includeDisabled && String((error as { code?: string })?.code || error).includes('permission')) {
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createSharedVoice(params: {
  name: string;
  description: string;
  referenceText: string;
  audioBlob: Blob;
  durationSec: number;
  mimeType: string;
  order: number;
  adminEmail: string;
}): Promise<SharedVoice> {
  const id = generateSafeId('sv');
  const ext = params.mimeType.includes('mpeg') ? 'mp3' : 'wav';
  const storagePath = `sharedVoices/${id}.${ext}`;
  const storageRef = ref(storage, storagePath);

  await uploadBytes(storageRef, params.audioBlob, { contentType: params.mimeType });
  const audioUrl = await getDownloadURL(storageRef);

  const payload = {
    id,
    name: params.name.trim(),
    description: params.description.trim(),
    referenceText: params.referenceText.trim(),
    storagePath,
    audioUrl,
    durationSec: Number(params.durationSec.toFixed(1)),
    mimeType: params.mimeType,
    enabled: true,
    order: params.order,
    createdBy: params.adminEmail,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'sharedVoices', id), payload);
  } catch (error) {
    await deleteObject(storageRef).catch(() => {});
    handleFirestoreError(error, OperationType.CREATE, `sharedVoices/${id}`);
  }

  return { ...payload, createdAt: new Date(), updatedAt: new Date() };
}

export async function updateSharedVoice(
  id: string,
  patch: Partial<Pick<SharedVoice, 'name' | 'description' | 'referenceText' | 'enabled' | 'order'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'sharedVoices', id), { ...patch, updatedAt: serverTimestamp() });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `sharedVoices/${id}`);
  }
}

/** อัปโหลดเสียงตัวอย่าง (โคลนจากต้นแบบ) แล้วผูกกับเสียงในคลัง */
export async function attachSharedVoicePreview(id: string, previewBlob: Blob): Promise<string> {
  const isWav = previewBlob.type.includes('wav');
  const previewPath = `sharedVoices/${id}-preview.${isWav ? 'wav' : 'mp3'}`;
  const storageRef = ref(storage, previewPath);
  await uploadBytes(storageRef, previewBlob, { contentType: isWav ? 'audio/wav' : 'audio/mpeg' });
  const previewUrl = await getDownloadURL(storageRef);
  try {
    await updateDoc(doc(db, 'sharedVoices', id), { previewUrl, previewPath, updatedAt: serverTimestamp() });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `sharedVoices/${id}`);
  }
  return previewUrl;
}

export async function deleteSharedVoice(id: string, storagePath: string, previewPath?: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'sharedVoices', id));
    if (storagePath) {
      await deleteObject(ref(storage, storagePath)).catch(() => {});
    }
    if (previewPath) {
      await deleteObject(ref(storage, previewPath)).catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `sharedVoices/${id}`);
  }
}
