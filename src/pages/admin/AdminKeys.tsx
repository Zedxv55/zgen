import { collection, doc, getDoc, getDocs, limit, orderBy, query } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { db } from '../../lib/firebase';
import { deleteUserApiKey, formatThaiDate, toggleApiKeyRevoked } from '../../services/firestoreService';
import type { ApiKeyRecord } from '../../types/studio';
import { mini } from './SiteForm';

/** คีย์ API ของทุกคน ระงับหรือลบได้ */
export const AdminKeys: React.FC<{ onError: (m: string) => void }> = ({ onError }) => {
  const [keys, setKeys] = useState<ApiKeyRecord[] | null>(null);
  const [emails, setEmails] = useState<Record<string, string>>({});

  useEffect(() => {
    void (async () => {
      try {
        const snap = await getDocs(query(collection(db, 'apiKeys'), orderBy('createdAt', 'desc'), limit(300)));
        const list = snap.docs.map((d) => d.data() as ApiKeyRecord);
        setKeys(list);
        const uids = [...new Set(list.map((k) => k.uid))];
        const pairs = await Promise.all(uids.map(async (uid) => [uid, String((await getDoc(doc(db, 'users', uid))).data()?.email || uid)] as const));
        setEmails(Object.fromEntries(pairs));
      } catch {
        onError('โหลดคีย์ไม่สำเร็จ');
      }
    })();
  }, [onError]);

  const revoke = async (k: ApiKeyRecord) => {
    try {
      await toggleApiKeyRevoked(k.id, !k.revoked);
      setKeys((all) => all?.map((x) => (x.id === k.id ? { ...x, revoked: !k.revoked } : x)) ?? null);
    } catch {
      onError('บันทึกไม่สำเร็จ');
    }
  };
  const remove = async (k: ApiKeyRecord) => {
    if (!window.confirm(`ลบคีย์ "${k.name}" ของ ${emails[k.uid] || k.uid}? คีย์นี้จะใช้ไม่ได้ทันที`)) return;
    try {
      await deleteUserApiKey(k.id);
      setKeys((all) => all?.filter((x) => x.id !== k.id) ?? null);
    } catch {
      onError('ลบไม่สำเร็จ');
    }
  };

  if (!keys) return <p className="py-16 text-center text-zinc-400">กำลังโหลด</p>;
  return (
    <div className="space-y-4">
      <p className="text-zinc-400">ระงับหรือลบแล้ว คีย์จะหยุดทำงานภายใน 30 วินาที ปิด API ทั้งเว็บได้ที่ หน้าเว็บ → ลิมิตและเปิดปิด</p>
      {keys.length === 0 && <p className="rounded-2xl bg-panel p-10 text-center text-zinc-400">ยังไม่มีใครสร้างคีย์</p>}
      <ul className="space-y-2">
        {keys.map((k) => (
          <li key={k.id} className={`rounded-2xl bg-panel p-4 flex flex-wrap items-center gap-3 ${k.revoked ? 'opacity-60' : ''}`}>
            <div className="flex-1 min-w-[200px]">
              <p className="font-semibold break-words">{k.name}</p>
              <p className="text-sm text-zinc-400 break-all">{emails[k.uid] || '...'} · {k.keyPrefix} · {formatThaiDate(k.createdAt)}</p>
            </div>
            <button type="button" onClick={() => void revoke(k)} className="h-11 px-4 rounded-xl text-[15px] bg-white/[0.08] hover:bg-white/[0.15] cursor-pointer">{k.revoked ? 'เปิดใช้' : 'ระงับ'}</button>
            <button type="button" className={mini} aria-label={`ลบคีย์ ${k.name}`} onClick={() => void remove(k)}><Trash2 className="w-4 h-4" /></button>
          </li>
        ))}
      </ul>
    </div>
  );
};
