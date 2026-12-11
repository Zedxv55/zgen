import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { myFeedback, sendFeedback, type FeedbackItem } from '../services/feedback';
import { useSite } from '../site/SiteContext';
import type { UserProfile } from '../types/studio';

/** กล่องแจ้งปัญหา/ขอเสียงเพิ่ม พร้อมดูคำตอบจากแอดมิน */
export const FeedbackDialog: React.FC<{ user: UserProfile; onClose: () => void }> = ({ user, onClose }) => {
  const { feedback } = useSite();
  const dialog = useRef<HTMLDialogElement | null>(null);
  const [kind, setKind] = useState(feedback.kinds[0] || '');
  const [text, setText] = useState('');
  const [state, setState] = useState<'edit' | 'send' | 'sent'>('edit');
  const [error, setError] = useState('');
  const [past, setPast] = useState<FeedbackItem[]>([]);

  useEffect(() => dialog.current?.showModal(), []);
  useEffect(() => {
    myFeedback(user.uid).then(setPast).catch(() => {});
  }, [user.uid, state]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || state === 'send') return;
    setState('send');
    setError('');
    try {
      await sendFeedback(user, kind, text.trim());
      setText('');
      setState('sent');
    } catch {
      setError('ส่งไม่สำเร็จ ลองใหม่อีกครั้ง');
      setState('edit');
    }
  };

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      aria-label={feedback.title}
      className="m-auto w-[min(560px,94vw)] max-h-[90dvh] rounded-[28px] bg-panel text-white p-0 backdrop:bg-[#000]/70"
    >
      <div className="p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold">{feedback.title}</h2>
            <p className="text-zinc-400 mt-1">{feedback.sub}</p>
          </div>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="ปิด" className="w-11 h-11 -mr-2 -mt-1 shrink-0 grid place-items-center rounded-full hover:bg-white/10 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {state === 'sent' ? (
          <div className="space-y-4" role="status">
            <p className="text-xl font-semibold">{feedback.thanks}</p>
            <button type="button" onClick={() => setState('edit')} className="h-11 px-5 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] cursor-pointer">
              ส่งอีกเรื่อง
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            {feedback.kinds.length > 1 && (
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="เรื่อง">
                {feedback.kinds.filter(Boolean).map((k) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={kind === k}
                    onClick={() => setKind(k)}
                    className={`h-11 px-4 rounded-full text-[15px] cursor-pointer ${kind === k ? 'bg-white text-black font-medium' : 'bg-white/[0.08] hover:bg-white/[0.15]'}`}
                  >
                    {k}
                  </button>
                ))}
              </div>
            )}
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={2000}
              rows={5}
              aria-label="ข้อความ"
              placeholder={feedback.placeholder}
              className="w-full rounded-2xl bg-black p-4 text-lg leading-relaxed placeholder:text-zinc-500 focus:outline-2 focus:outline-white"
            />
            {error && <p role="alert" className="text-red-300">{error}</p>}
            <button type="submit" disabled={!text.trim() || state === 'send'} className="w-full h-14 rounded-2xl bg-white text-black text-lg font-bold cursor-pointer disabled:bg-zinc-800 disabled:text-zinc-400 disabled:cursor-not-allowed">
              {state === 'send' ? 'กำลังส่ง' : 'ส่ง'}
            </button>
          </form>
        )}

        {past.length > 0 && (
          <details className="border-t border-white/10 pt-4">
            <summary className="cursor-pointer text-zinc-300">ที่เคยส่ง {past.length} เรื่อง</summary>
            <ul className="mt-3 space-y-3">
              {past.map((f) => (
                <li key={f.id} className="rounded-2xl bg-black p-4 space-y-2">
                  <p className="text-sm text-zinc-400">{f.kind} · {f.status === 'done' ? 'เสร็จแล้ว' : 'รับเรื่องแล้ว'}</p>
                  <p className="whitespace-pre-line break-words">{f.text}</p>
                  {f.reply && <p className="rounded-xl bg-white/[0.08] px-4 py-3 whitespace-pre-line break-words">ทีมงาน: {f.reply}</p>}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </dialog>
  );
};
