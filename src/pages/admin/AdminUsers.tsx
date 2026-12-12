import {
  collection,
  deleteDoc,
  doc,
  type DocumentSnapshot,
  endAt,
  getCountFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  type QueryConstraint,
  type QuerySnapshot,
  serverTimestamp,
  startAfter,
  startAt,
  where,
  writeBatch,
} from 'firebase/firestore';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { db } from '../../lib/firebase';
import { formatThaiDate } from '../../services/firestoreService';
import { loadUsage, rankPeople, type Rank } from '../../services/usage';
import type { UserProfile } from '../../types/studio';

const PAGE = 50;
type Filter = 'all' | 'limited' | 'disabled';
type Patch = Partial<Pick<UserProfile, 'disabled' | 'unlimited' | 'tokenBalance' | 'displayName'>>;

const users = () => collection(db, 'users');

async function updateUsers(uids: string[], patch: Patch): Promise<void> {
  for (let i = 0; i < uids.length; i += 400) {
    const batch = writeBatch(db);
    uids.slice(i, i + 400).forEach((uid) => batch.update(doc(db, 'users', uid), { ...patch, updatedAt: serverTimestamp() }));
    await batch.commit();
  }
}

/** ลบประวัติและคีย์ของคนนี้ (account = ลบบัญชีด้วย) คืนจำนวนรายการที่ลบ */
async function wipeUser(uid: string, account: boolean): Promise<number> {
  let n = 0;
  for (const name of ['apiKeys', 'keyLookup', 'feedback', 'generations']) {
    for (;;) {
      const snap = await getDocs(query(collection(db, name), where('uid', '==', uid), limit(400))).catch((err) => {
        // ฐานข้อมูลไม่ให้ค้นชุดนี้ (เช่น keyLookup) คีย์ใช้ไม่ได้อยู่แล้วเมื่อ apiKeys ถูกลบ
        if (name === 'generations' || name === 'apiKeys') throw err;
        return null;
      });
      if (!snap || snap.empty) break;
      const b = writeBatch(db);
      snap.docs.forEach((d) => b.delete(d.ref));
      await b.commit();
      n += snap.size;
    }
  }
  for (;;) {
    const snap = await getDocs(query(collection(db, 'users', uid, 'gens'), limit(400))).catch(() => null);
    if (!snap || snap.empty) break;
    const b = writeBatch(db);
    snap.docs.forEach((d) => b.delete(d.ref));
    await b.commit();
    n += snap.size;
  }
  if (account) await deleteDoc(doc(db, 'users', uid));
  return n;
}

const btn = 'h-11 px-4 rounded-xl text-[15px] whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors';
const soft = `${btn} bg-white/[0.08] hover:bg-white/[0.15]`;

/** จัดการผู้ใช้: โหลดทีละ 50 คน ค้นหาที่ฐานข้อมูล จึงใช้ได้แม้มีผู้ใช้เป็นแสน */
export const AdminUsers: React.FC<{ onNotice: (m: string) => void; onError: (m: string) => void }> = ({ onNotice, onError }) => {
  const [rows, setRows] = useState<UserProfile[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(0);
  const [more, setMore] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [open, setOpen] = useState<UserProfile | null>(null);
  const [usage, setUsage] = useState<Map<string, Rank>>(new Map());
  const cursors = useRef<DocumentSnapshot[]>([]);
  const requestNo = useRef(0);

  // รอพิมพ์เสร็จก่อนค่อยค้น
  useEffect(() => {
    const t = setTimeout(() => setTerm(search.trim().toLowerCase()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(
    async (p: number) => {
      const no = ++requestNo.current;
      setLoading(true);
      setPicked([]);
      const where_: QueryConstraint[] =
        filter === 'disabled' ? [where('disabled', '==', true)] : filter === 'limited' ? [where('unlimited', '==', false)] : [];
      // ตัวกรองไม่เรียงลำดับ เพื่อไม่ต้องสร้าง index เพิ่ม
      const order: QueryConstraint[] = term
        ? [orderBy('email'), startAt(term), endAt(`${term}`)]
        : filter === 'all'
        ? [orderBy('createdAt', 'desc')]
        : [];
      const base = term ? order : [...where_, ...order];
      try {
        const after = p > 0 && cursors.current[p - 1] ? [startAfter(cursors.current[p - 1])] : [];
        const range = term && after.length ? [orderBy('email'), ...after, endAt(`${term}`)] : [...base, ...after];
        const snap = await getDocs(query(users(), ...range, limit(PAGE + 1)));
        if (no !== requestNo.current) return;
        const docs = snap.docs.slice(0, PAGE);
        if (docs.length) cursors.current[p] = docs[docs.length - 1];
        setRows(docs.map((d) => d.data() as UserProfile));
        setMore(snap.docs.length > PAGE);
        setPage(p);
        if (p === 0) {
          const count = await getCountFromServer(query(users(), ...base));
          if (no === requestNo.current) setTotal(count.data().count);
        }
      } catch {
        if (no === requestNo.current) onError('โหลดรายชื่อผู้ใช้ไม่สำเร็จ ลองใหม่อีกครั้ง');
      } finally {
        if (no === requestNo.current) setLoading(false);
      }
    },
    [filter, term, onError]
  );

  useEffect(() => {
    cursors.current = [];
    void load(0);
  }, [load]);

  useEffect(() => {
    loadUsage()
      .then((u) => setUsage(new Map(rankPeople(u, 0, true).map((r) => [r.uid, r]))))
      .catch(() => {});
  }, []);

  const apply = async (uids: string[], patch: Patch, done: string) => {
    try {
      await updateUsers(uids, patch);
      setRows((prev) => prev.map((u) => (uids.includes(u.uid) ? { ...u, ...patch } : u)));
      setOpen((o) => (o && uids.includes(o.uid) ? { ...o, ...patch } : o));
      setPicked([]);
      onNotice(done);
    } catch {
      onError('บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง');
    }
  };

  const resetAll = async () => {
    const answer = window.prompt('ตั้งโทเค็นของทุกคนเป็นเท่าไหร่?', '10000');
    if (answer === null) return;
    const n = Number(answer);
    if (!Number.isFinite(n) || n < 0) return onError('จำนวนโทเค็นไม่ถูกต้อง');
    if (!window.confirm(`ตั้งโทเค็นของทุกคนเป็น ${n.toLocaleString()}? ยอดเดิมจะหายและย้อนกลับไม่ได้`)) return;
    let done = 0;
    try {
      let last: DocumentSnapshot | null = null;
      for (;;) {
        const snap: QuerySnapshot = await getDocs(query(users(), orderBy('createdAt', 'desc'), ...(last ? [startAfter(last)] : []), limit(400)));
        if (snap.empty) break;
        await updateUsers(snap.docs.map((d) => d.id), { tokenBalance: n });
        done += snap.size;
        last = snap.docs[snap.docs.length - 1];
        onNotice(`ตั้งโทเค็นแล้ว ${done.toLocaleString()} คน`);
      }
      await load(0);
    } catch {
      onError(`หยุดกลางทาง ตั้งไปแล้ว ${done.toLocaleString()} คน กดใหม่เพื่อทำต่อได้`);
    }
  };

  const filters: Array<[Filter, string]> = [
    ['all', 'ทุกคน'],
    ['limited', 'จำกัดโทเค็น'],
    ['disabled', 'ปิดบัญชี'],
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-5 h-5 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="พิมพ์ต้นอีเมลเพื่อค้นหา"
            aria-label="ค้นหาผู้ใช้จากอีเมล"
            className="w-full h-12 rounded-xl bg-panel pl-12 pr-4 text-base placeholder:text-zinc-500 focus:outline-2 focus:outline-white"
          />
        </div>
        <div className="flex gap-1 p-1 rounded-xl bg-panel">
          {filters.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={filter === id}
              disabled={Boolean(term)}
              onClick={() => setFilter(id)}
              className={`h-10 px-4 rounded-lg text-[15px] cursor-pointer disabled:opacity-40 ${filter === id ? 'bg-white text-black font-medium' : 'text-zinc-300 hover:text-white'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 min-h-11">
        {picked.length ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[15px] mr-1">เลือก {picked.length} คน</span>
            <button type="button" className={soft} onClick={() => void apply(picked, { unlimited: true }, 'เปิดใช้ไม่จำกัดแล้ว')}>ใช้ไม่จำกัด</button>
            <button type="button" className={soft} onClick={() => void apply(picked, { unlimited: false }, 'เปลี่ยนเป็นจำกัดโทเค็นแล้ว')}>จำกัดโทเค็น</button>
            <button type="button" className={soft} onClick={() => void apply(picked, { disabled: false }, 'เปิดบัญชีแล้ว')}>เปิดบัญชี</button>
            <button
              type="button"
              className={`${btn} bg-red-500/20 text-red-200 hover:bg-red-500/35`}
              onClick={() => window.confirm(`ปิดบัญชี ${picked.length} คน? เขาจะสร้างเสียงไม่ได้จนกว่าจะเปิดให้ใหม่`) && void apply(picked, { disabled: true }, 'ปิดบัญชีแล้ว')}
            >
              ปิดบัญชี
            </button>
          </div>
        ) : (
          <p className="text-[15px] text-zinc-400" aria-live="polite">
            {total === null ? 'กำลังนับ' : `${total.toLocaleString()} คน`}
            {loading && ' · กำลังโหลด'}
          </p>
        )}
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => void resetAll()} className="h-11 px-3 text-[15px] text-zinc-400 hover:text-white cursor-pointer">
            รีเซ็ตโทเค็นทุกคน
          </button>
          <button type="button" aria-label="หน้าก่อน" disabled={page === 0 || loading} onClick={() => void load(page - 1)} className={`${soft} px-3`}>
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="text-[15px] text-zinc-400 tabular-nums min-w-[92px] text-center">
            หน้า {page + 1}
            {total ? ` / ${Math.max(1, Math.ceil(total / PAGE)).toLocaleString()}` : ''}
          </span>
          <button type="button" aria-label="หน้าถัดไป" disabled={!more || loading} onClick={() => void load(page + 1)} className={`${soft} px-3`}>
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl bg-panel">
        <table className="w-full text-left text-[15px]">
          <thead className="text-sm text-zinc-400 border-b border-white/10">
            <tr>
              <th className="w-12 pl-4 py-3">
                <input
                  type="checkbox"
                  aria-label="เลือกทั้งหน้า"
                  checked={rows.length > 0 && picked.length === rows.length}
                  onChange={(e) => setPicked(e.target.checked ? rows.map((u) => u.uid) : [])}
                  className="w-4 h-4 accent-white"
                />
              </th>
              <th className="py-3 pr-4 font-medium">ผู้ใช้</th>
              <th className="py-3 pr-4 font-medium text-right">ตัวอักษรที่สร้าง</th>
              <th className="py-3 pr-4 font-medium text-right">โทเค็น</th>
              <th className="py-3 pr-4 font-medium">สถานะ</th>
              <th className="py-3 pr-5 font-medium">สมัครเมื่อ</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.uid} onClick={() => setOpen(u)} className="border-b border-white/[0.06] last:border-0 hover:bg-white/[0.06] cursor-pointer">
                <td className="pl-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                  <input
                    type="checkbox"
                    aria-label={`เลือก ${u.email}`}
                    checked={picked.includes(u.uid)}
                    onChange={() => setPicked((p) => (p.includes(u.uid) ? p.filter((x) => x !== u.uid) : [...p, u.uid]))}
                    className="w-4 h-4 accent-white"
                  />
                </td>
                <td className="py-2.5 pr-4 max-w-[320px]">
                  <button type="button" className="block max-w-full truncate font-medium text-left cursor-pointer" onClick={() => setOpen(u)}>
                    {u.displayName}
                  </button>
                  <span className="block truncate text-sm text-zinc-400">{u.email}</span>
                </td>
                <td className="py-2.5 pr-4 text-right tabular-nums">{(usage.get(u.uid)?.chars || 0).toLocaleString()}</td>
                <td className="py-2.5 pr-4 text-right tabular-nums">{u.unlimited ? 'ไม่จำกัด' : u.tokenBalance.toLocaleString()}</td>
                <td className="py-2.5 pr-4">{u.disabled ? <span className="text-red-300">ปิดบัญชี</span> : <span className="text-zinc-300">ใช้งานได้</span>}</td>
                <td className="py-2.5 pr-5 text-zinc-400 whitespace-nowrap">{formatThaiDate(u.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && rows.length === 0 && (
          <p className="p-10 text-center text-zinc-400">{term ? `ไม่มีอีเมลที่ขึ้นต้นด้วย "${term}"` : 'ไม่มีผู้ใช้ในกลุ่มนี้'}</p>
        )}
      </div>

      {open && <UserPanel
          key={open.uid}
          user={open}
          usage={usage.get(open.uid)}
          onClose={() => setOpen(null)}
          onApply={(patch, done) => apply([open.uid], patch, done)}
          onWipe={async (account) => {
            try {
              const n = await wipeUser(open.uid, account);
              if (account) {
                setRows((prev) => prev.filter((u) => u.uid !== open.uid));
                setOpen(null);
              }
              onNotice(`${account ? 'ลบบัญชีแล้ว' : 'ลบประวัติแล้ว'} (${n.toLocaleString()} รายการ)`);
            } catch {
              onError('ลบไม่สำเร็จ ลองใหม่อีกครั้ง');
            }
          }}
        />}
    </div>
  );
};

const UserPanel: React.FC<{
  user: UserProfile;
  usage?: Rank;
  onClose: () => void;
  onApply: (patch: Patch, done: string) => Promise<void>;
  onWipe: (account: boolean) => Promise<void>;
}> = ({ user, usage, onClose, onApply, onWipe }) => {
  const [wiping, setWiping] = useState(false);
  const wipe = async (account: boolean) => {
    setWiping(true);
    await onWipe(account);
    setWiping(false);
  };
  const dialog = useRef<HTMLDialogElement | null>(null);
  const [amount, setAmount] = useState('1000');
  useEffect(() => dialog.current?.showModal(), []);
  const n = Math.max(0, Math.round(Number(amount) || 0));

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      aria-label={`ผู้ใช้ ${user.email}`}
      className="m-0 ml-auto h-dvh max-h-none w-full sm:w-[440px] max-w-none bg-panel text-white p-0 backdrop:bg-[#000]/70"
    >
      <div className="p-6 space-y-7">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <input
              defaultValue={user.displayName}
              maxLength={120}
              aria-label="ชื่อผู้ใช้"
              onBlur={(e) => {
                const name = e.target.value.trim();
                if (name && name !== user.displayName) void onApply({ displayName: name }, 'เปลี่ยนชื่อแล้ว');
              }}
              className="w-full text-2xl font-bold bg-transparent rounded-lg px-2 -mx-2 hover:bg-white/[0.06] focus:bg-black focus:outline-none"
            />
            <p className="text-zinc-400 break-all">{user.email}</p>
          </div>
          <button type="button" aria-label="ปิด" onClick={() => dialog.current?.close()} className="w-11 h-11 -mr-2 grid place-items-center cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-5">
          {[
            ['ตัวอักษรที่สร้าง', (usage?.chars || 0).toLocaleString()],
            ['จำนวนครั้ง', (usage?.clips || 0).toLocaleString()],
            ['ใช้มาแล้ว', usage ? `${usage.sinceDays} วัน` : 'ยังไม่เคยใช้'],
            ['วันที่เข้ามาใช้', usage ? `${usage.activeDays} วัน` : '-'],
            ['สมัครเมื่อ', formatThaiDate(user.createdAt)],
            ['โทเค็น', user.unlimited ? 'ไม่จำกัด' : user.tokenBalance.toLocaleString()],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-sm text-zinc-400">{k}</dt>
              <dd className="text-lg font-semibold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="space-y-3">
          <label htmlFor="token-amount" className="block text-[15px]">
            ปรับโทเค็น
          </label>
          <input id="token-amount" type="number" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full h-12 rounded-xl bg-black px-4 text-base" />
          <div className="grid grid-cols-3 gap-2">
            <button type="button" className={soft} onClick={() => void onApply({ tokenBalance: user.tokenBalance + n }, 'เพิ่มโทเค็นแล้ว')}>เพิ่ม</button>
            <button type="button" className={soft} onClick={() => void onApply({ tokenBalance: Math.max(0, user.tokenBalance - n) }, 'ลดโทเค็นแล้ว')}>ลด</button>
            <button type="button" className={soft} onClick={() => void onApply({ tokenBalance: n }, 'ตั้งโทเค็นแล้ว')}>ตั้งเท่านี้</button>
          </div>
          <button type="button" className={`${soft} w-full`} onClick={() => void onApply({ unlimited: !user.unlimited }, 'บันทึกแล้ว')}>
            {user.unlimited ? 'เปลี่ยนเป็นจำกัดโทเค็น' : 'ให้ใช้ไม่จำกัด'}
          </button>
        </div>

        <button
          type="button"
          className={`${btn} w-full ${user.disabled ? 'bg-white text-black' : 'bg-red-500/20 text-red-200 hover:bg-red-500/35'}`}
          onClick={() => (user.disabled || window.confirm('ปิดบัญชีนี้? เขาจะสร้างเสียงไม่ได้จนกว่าจะเปิดให้ใหม่')) && void onApply({ disabled: !user.disabled }, user.disabled ? 'เปิดบัญชีแล้ว' : 'ปิดบัญชีแล้ว')}
        >
          {user.disabled ? 'เปิดบัญชี' : 'ปิดบัญชี'}
        </button>

        <details className="border-t border-white/10 pt-4">
          <summary className="cursor-pointer text-[15px] text-zinc-400">ลบข้อมูล</summary>
          <div className="mt-3 space-y-2">
            <button type="button" disabled={wiping} className={`${soft} w-full`} onClick={() => window.confirm(`ลบประวัติและคีย์ API ทั้งหมดของ ${user.email}? ย้อนกลับไม่ได้`) && void wipe(false)}>
              ลบประวัติทั้งหมด
            </button>
            <button type="button" disabled={wiping} className={`${btn} w-full bg-red-500/20 text-red-200 hover:bg-red-500/35`} onClick={() => window.prompt(`ลบบัญชีและข้อมูลทั้งหมด ย้อนกลับไม่ได้ พิมพ์อีเมล ${user.email} เพื่อยืนยัน`) === user.email && void wipe(true)}>
              ลบบัญชี
            </button>
            <p className="text-sm text-zinc-400">คนที่ถูกลบล็อกอินใหม่ได้ ถ้าไม่อยากให้ใช้อีก ให้กดปิดบัญชีแทน</p>
          </div>
        </details>
      </div>
    </dialog>
  );
};
