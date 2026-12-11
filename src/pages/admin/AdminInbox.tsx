import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { allFeedback, deleteFeedback, updateFeedback, type FeedbackItem } from '../../services/feedback';
import { isPermissionError } from '../../services/voiceLibrary';
import { RulesHelp } from './RulesHelp';
import { mini } from './SiteForm';

type Filter = 'new' | 'done' | 'all';
const FILTERS: Array<[Filter, string]> = [
  ['new', 'รอดู'],
  ['done', 'เสร็จแล้ว'],
  ['all', 'ทั้งหมด'],
];
const soft = 'h-11 px-4 rounded-xl text-[15px] bg-white/[0.08] hover:bg-white/[0.15] cursor-pointer disabled:opacity-40';

/** ข้อความที่ผู้ใช้แจ้งปัญหาหรือขอเสียงเพิ่ม ตอบกลับได้ ผู้ใช้เห็นคำตอบในกล่องเดิม */
export const AdminInbox: React.FC<{ onError: (m: string) => void }> = ({ onError }) => {
  const [items, setItems] = useState<FeedbackItem[] | null>(null);
  const [filter, setFilter] = useState<Filter>('new');
  const [needRules, setNeedRules] = useState(false);
  const [replies, setReplies] = useState<Record<string, string>>({});

  useEffect(() => {
    allFeedback()
      .then(setItems)
      .catch((err) => (isPermissionError(err) ? setNeedRules(true) : onError('โหลดข้อความไม่สำเร็จ')));
  }, [onError]);

  const change = async (f: FeedbackItem, patch: Partial<Pick<FeedbackItem, 'status' | 'reply'>>) => {
    try {
      await updateFeedback(f.id, patch);
      setItems((all) => all?.map((x) => (x.id === f.id ? { ...x, ...patch } : x)) ?? null);
    } catch {
      onError('บันทึกไม่สำเร็จ');
    }
  };
  const remove = async (f: FeedbackItem) => {
    if (!window.confirm('ลบข้อความนี้ถาวร?')) return;
    try {
      await deleteFeedback(f.id);
      setItems((all) => all?.filter((x) => x.id !== f.id) ?? null);
    } catch {
      onError('ลบไม่สำเร็จ');
    }
  };

  if (needRules) return <RulesHelp feature="กล่องข้อความ" />;
  if (!items) return <p className="py-16 text-center text-zinc-400">กำลังโหลด</p>;
  const shown = items.filter((f) => filter === 'all' || f.status === filter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {FILTERS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} className={`h-11 px-4 rounded-xl text-[15px] cursor-pointer ${filter === id ? 'bg-white text-black font-medium' : 'bg-white/[0.08] hover:bg-white/[0.15]'}`}>
            {label} {items.filter((f) => id === 'all' || f.status === id).length}
          </button>
        ))}
      </div>
      {shown.length === 0 && <p className="rounded-2xl bg-panel p-10 text-center text-zinc-400">{filter === 'new' ? 'ไม่มีข้อความใหม่' : 'ยังไม่มีข้อความ'}</p>}
      <ul className="space-y-3">
        {shown.map((f) => {
          const reply = replies[f.id] ?? f.reply;
          return (
            <li key={f.id} className="rounded-2xl bg-panel p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[15px]"><span className="font-semibold">{f.kind}</span> <span className="text-zinc-400 break-all">{f.email}</span></p>
                  <p className="text-sm text-zinc-400">{f.createdAt ? new Date(f.createdAt.seconds * 1000).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</p>
                </div>
                <button type="button" className={mini} aria-label="ลบข้อความ" onClick={() => void remove(f)}><Trash2 className="w-4 h-4" /></button>
              </div>
              <p className="text-lg whitespace-pre-line break-words">{f.text}</p>
              <textarea rows={2} maxLength={2000} value={reply} onChange={(e) => setReplies((r) => ({ ...r, [f.id]: e.target.value }))} placeholder="ตอบกลับ (ผู้ใช้จะเห็นในปุ่มแจ้งปัญหา)" aria-label="ตอบกลับ" className="w-full rounded-xl bg-black px-4 py-3 text-base placeholder:text-zinc-500" />
              <div className="flex flex-wrap gap-2">
                <button type="button" className={soft} disabled={reply === f.reply} onClick={() => void change(f, { reply: reply.trim(), status: 'done' })}>ส่งคำตอบ</button>
                <button type="button" className={soft} onClick={() => void change(f, { status: f.status === 'done' ? 'new' : 'done' })}>{f.status === 'done' ? 'ย้ายกลับไปรอดู' : 'เสร็จแล้ว'}</button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
