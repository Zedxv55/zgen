import { Firestore, FieldValue } from 'firebase-admin/firestore';

const LIMIT_PER_MINUTE = 10;
const WINDOW_MS = 60_000;

export async function enforceRateLimit(
  db: Firestore,
  uid: string
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const ref = db.collection('rateLimits').doc(uid);
  const now = Date.now();
  const cutoff = now - WINDOW_MS;

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.exists ? snap.data() : undefined;
    const rawTimestamps = Array.isArray(data?.timestamps) ? (data!.timestamps as number[]) : [];
    const recent = rawTimestamps.filter((ts) => typeof ts === 'number' && ts > cutoff);

    if (recent.length >= LIMIT_PER_MINUTE) {
      const oldest = recent[0];
      const retryAfterSec = Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 1000));
      return { allowed: false, retryAfterSec };
    }

    recent.push(now);
    tx.set(
      ref,
      {
        timestamps: recent,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
    return { allowed: true, retryAfterSec: 0 };
  });
}
