import { Firestore, FieldValue } from 'firebase-admin/firestore';

const LIMIT_PER_MINUTE = 10;
/** ลิมิตรวมทั้งเว็บ (ทุกคน + AI รวมกัน) */
const GLOBAL_LIMIT_PER_MINUTE = 10;
const GLOBAL_DOC_ID = '_global';
const WINDOW_MS = 60_000;

export async function enforceRateLimit(
  db: Firestore,
  uid: string
): Promise<{ allowed: boolean; retryAfterSec: number; scope?: 'user' | 'global' }> {
  const userRef = db.collection('rateLimits').doc(uid);
  const globalRef = db.collection('rateLimits').doc(GLOBAL_DOC_ID);
  const now = Date.now();
  const cutoff = now - WINDOW_MS;

  const recentOf = (data: FirebaseFirestore.DocumentData | undefined) =>
    (Array.isArray(data?.timestamps) ? (data!.timestamps as number[]) : []).filter(
      (ts) => typeof ts === 'number' && ts > cutoff
    );
  const waitSec = (recent: number[]) =>
    Math.max(1, Math.ceil((recent[0] + WINDOW_MS - now) / 1000));

  return db.runTransaction(async (tx) => {
    const [userSnap, globalSnap] = await Promise.all([tx.get(userRef), tx.get(globalRef)]);
    const userRecent = recentOf(userSnap.data());
    const globalRecent = recentOf(globalSnap.data());

    if (userRecent.length >= LIMIT_PER_MINUTE) {
      return { allowed: false, retryAfterSec: waitSec(userRecent), scope: 'user' as const };
    }
    if (globalRecent.length >= GLOBAL_LIMIT_PER_MINUTE) {
      return { allowed: false, retryAfterSec: waitSec(globalRecent), scope: 'global' as const };
    }

    tx.set(userRef, { timestamps: [...userRecent, now], updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    tx.set(globalRef, { timestamps: [...globalRecent, now], updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    return { allowed: true, retryAfterSec: 0 };
  });
}
