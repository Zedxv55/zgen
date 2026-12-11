import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

/** บันทึกรายละเอียดใน console แล้วโยนข้อความที่ผู้ใช้อ่านรู้เรื่อง (ห้ามใส่อีเมลหรือ error ดิบ) */
export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const code = (error as { code?: string })?.code || '';
  const raw = error instanceof Error ? error.message : String(error);
  console.error(`Firestore ${operationType} ${path}: ${code} ${raw}`);
  const e = new Error(
    /resource-exhausted|quota/i.test(code + raw)
      ? 'ฐานข้อมูลใช้ครบโควตาฟรีของวันนี้แล้ว จะกลับมาเองราวบ่าย 3 โมง'
      : /permission/i.test(code + raw)
      ? 'ไม่มีสิทธิ์เข้าถึงข้อมูลส่วนนี้ ลองล็อกอินใหม่'
      : 'ติดต่อฐานข้อมูลไม่สำเร็จ ลองใหม่อีกครั้ง'
  );
  throw Object.assign(e, { code: code || 'unknown' });
}
