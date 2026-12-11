import { collection, doc, type DocumentSnapshot, getDocs, limit, orderBy, query, startAfter, where, writeBatch } from 'firebase/firestore';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { db } from '../../lib/firebase';
import { formatThaiDate } from '../../services/firestoreService';
import type { GenerationRecord } from '../../types/studio';
import { countChars, publicModelName } from '../../utils/studioLogic';

const PAGE = 50;
const soft = 'h-11 px-4 rounded-xl text-[15px] bg-white/[0.08] hover:bg-white/[0.15] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';

/** เสียงที่ทุกคนสร้าง (ข้อความอย่างเดียว ไฟล์เสียงอยู่ในเครื่องผู้ใช้) ค้นด้วยอีเมล และลบได้ */
export const AdminWorks: React.FC<{ onNotice: (m: string) => void; onError: (m: string) => void }> = ({ onNotice, onError }) => {
  const [rows, setRows] = useState<GenerationRecord[]>([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [email, setEmail] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const last = useRef<DocumentSnapshot | null>(null);

  const load = useCallback(
    async (next: boolean) => {
      setLoading(true);
      if (!next) {
        last.current = null;
        setPicked([]);
      }
      try {
        // ค้นด้วยอีเมลไม่เรียงที่ฐานข้อมูล เพื่อไม่ต้องสร้าง index
        const snap = await getDocs(
          email
            ? query(collection(db, 'generations'), where('userEmail', '==', email), limit(500))
            : query(collection(db, 'generations'), orderBy('createdAt', 'desc'), ...(next && last.current ? [startAfter(last.current)] : []), limit(PAGE))
        );
        last.current = snap.docs[snap.docs.length - 1] || null;
        let got = snap.docs.map((d) => d.data() as GenerationRecord);
        const t = (g: GenerationRecord) => (g.createdAt as { seconds?: number } | null)?.seconds || 0;
        if (email) got = got.sort((a, b) => t(b) - t(a));
        setRows((prev) => (next ? [...prev, ...got] : got));
        setMore(!email && snap.size === PAGE);
      } catch {
        onError('โหลดรายการไม่สำเร็จ');
      } finally {
        setLoading(false);
      }
    },
    [email, onError]
  );
  useEffect(() => void load(false), [load]);

  const remove = async () => {
    if (!window.confirm(`ลบ ${picked.length} รายการถาวร? ผู้ใช้จะไม่เห็นในประวัติอีก`)) return;
    try {
      for (let i = 0; i < picked.length; i += 400) {
        const b = writeBatch(db);
        picked.slice(i, i + 400).forEach((id) => b.delete(doc(db, 'generations', id)));
        await b.commit();
      }
      setRows((prev) => prev.filter((g) => !picked.includes(g.id)));
      onNotice(`ลบแล้ว ${picked.length} รายการ`);
      setPicked([]);
    } catch {
      onError('ลบไม่สำเร็จ ลองใหม่อีกครั้ง');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setEmail(search.trim().toLowerCase());
          }}
          className="relative flex-1 min-w-[240px]"
        >
          <Search className="w-5 h-5 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              if (!e.target.value) setEmail('');
            }}
            placeholder="ใส่อีเมลเต็มแล้วกด Enter"
            aria-label="ค้นหาด้วยอีเมล"
            className="w-full h-12 rounded-xl bg-panel pl-12 pr-4 text-base placeholder:text-zinc-500"
          />
        </form>
        <button type="button" className={soft} onClick={() => setPicked(picked.length === rows.length ? [] : rows.map((g) => g.id))} disabled={!rows.length}>
          {picked.length === rows.length && rows.length ? 'ไม่เลือก' : 'เลือกทั้งหมดที่เห็น'}
        </button>
        {picked.length > 0 && (
          <button type="button" onClick={() => void remove()} className="h-11 px-4 rounded-xl text-[15px] bg-red-500/20 text-red-200 hover:bg-red-500/35 cursor-pointer">
            ลบ {picked.length} รายการ
          </button>
        )}
      </div>

      {!loading && rows.length === 0 && <p className="rounded-2xl bg-panel p-10 text-center text-zinc-400">{email ? `ไม่มีรายการของ ${email}` : 'ยังไม่มีรายการ'}</p>}
      <ul className="space-y-2">
        {rows.map((g) => (
          <li key={g.id} className="rounded-2xl bg-panel p-4 flex gap-4">
            <input type="checkbox" checked={picked.includes(g.id)} onChange={() => setPicked((p) => (p.includes(g.id) ? p.filter((x) => x !== g.id) : [...p, g.id]))} aria-label={`เลือกรายการของ ${g.userEmail}`} className="w-5 h-5 mt-1 shrink-0 accent-white" />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-zinc-400 break-words">
                <span className="text-zinc-200">{g.userEmail || 'ไม่ทราบอีเมล'}</span> · {g.voice} · {publicModelName(g.modelName)} · {countChars(g.text).toLocaleString()} ตัวอักษร · {formatThaiDate(g.createdAt)}
              </p>
              <p className="mt-1 whitespace-pre-line break-words line-clamp-4">{g.text}</p>
              {g.status === 'error' && <p className="mt-1 text-sm text-red-300 break-words">ไม่สำเร็จ: {g.error}</p>}
            </div>
          </li>
        ))}
      </ul>
      {loading && <p className="py-6 text-center text-zinc-400">กำลังโหลด</p>}
      {more && !loading && <button type="button" className={soft} onClick={() => void load(true)}>ดูเพิ่ม</button>}
    </div>
  );
};
