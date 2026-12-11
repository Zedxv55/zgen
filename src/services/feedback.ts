import { collection, deleteDoc, doc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { UserProfile } from '../types/studio';
import { generateSafeId } from '../utils/studioLogic';

export interface FeedbackItem {
  id: string;
  uid: string;
  email: string;
  kind: string;
  text: string;
  status: 'new' | 'done';
  reply: string;
  createdAt: { seconds: number } | null;
}

const col = () => collection(db, 'feedback');
const newest = (a: FeedbackItem, b: FeedbackItem) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);

export async function sendFeedback(user: UserProfile, kind: string, text: string): Promise<void> {
  const id = generateSafeId('fb');
  await setDoc(doc(db, 'feedback', id), {
    id,
    uid: user.uid,
    email: user.email,
    kind: kind.slice(0, 60),
    text: text.slice(0, 2000),
    status: 'new',
    reply: '',
    createdAt: serverTimestamp(),
  });
}

/** ของตัวเอง (ไม่เรียงที่ฐานข้อมูล เพื่อไม่ต้องสร้าง index) */
export async function myFeedback(uid: string): Promise<FeedbackItem[]> {
  const snap = await getDocs(query(col(), where('uid', '==', uid), limit(50)));
  return snap.docs.map((d) => d.data() as FeedbackItem).sort(newest);
}

// --- แอดมิน ---
export async function allFeedback(): Promise<FeedbackItem[]> {
  const snap = await getDocs(query(col(), orderBy('createdAt', 'desc'), limit(300)));
  return snap.docs.map((d) => d.data() as FeedbackItem);
}
export const updateFeedback = (id: string, patch: Partial<Pick<FeedbackItem, 'status' | 'reply'>>) => updateDoc(doc(db, 'feedback', id), patch);
export const deleteFeedback = (id: string) => deleteDoc(doc(db, 'feedback', id));
