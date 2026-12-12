import React, { useEffect, useMemo, useState } from 'react';
import { RotateCcw, Search, Trash2 } from 'lucide-react';
import { WavePlayer } from '../components/WavePlayer';
import { deleteGenerationRecord, fetchUserGenerations, formatThaiDate } from '../services/firestoreService';
import { isQuotaError } from '../services/publicInfo';
import { deleteClip, getCache, liveClips, setCache, type LocalClip } from '../services/localStore';
import { useSite } from '../site/SiteContext';
import type { GenerationRecord, UserProfile } from '../types/studio';
import { audioExtension } from '../utils/audioUtils';
import { publicModelName } from '../utils/studioLogic';
import { useNow } from '../utils/useNow';
import { voiceColor } from '../utils/voiceColor';

interface HistoryPageProps {
  user: UserProfile;
  /** เอาข้อความกลับไปสร้างใหม่ที่สตูดิโอ */
  onReuse: (text: string) => void;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({ user, onReuse }) => {
  const { history } = useSite();
  const now = useNow(20_000);
  const [items, setItems] = useState<GenerationRecord[]>([]);
  const [clips, setClips] = useState<LocalClip[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    void (async () => {
      const mine = await liveClips(user.uid, history.keepMinutes).catch((): LocalClip[] => []);
      if (!live) return;
      setClips(mine);
      // เพิ่งสร้างในเครื่องนี้ ยังไม่อยู่ในรายการที่จำไว้
      const withLocal = (list: GenerationRecord[]) => [
        ...mine
          .filter((c) => c.text && !list.some((g) => g.id === c.id))
          .sort((a, b) => b.at - a.at)
          .map((c) => ({ id: c.id, text: c.text, voice: c.voice || '', modelName: c.model || '', status: 'success', createdAt: new Date(c.at) }) as GenerationRecord),
        ...list,
      ];
      const key = `history:${user.uid}`;
      const saved = await getCache<{ at: number; items: GenerationRecord[] }>(key).catch(() => undefined);
      if (!live) return;
      if (saved) {
        setItems(withLocal(saved.items));
        setLoading(false);
        if (Date.now() - saved.at < 300_000) return;
      }
      try {
        const got = (await fetchUserGenerations(user.uid))
          .filter((g) => g.status === 'success')
          .map((g) => ({ ...g, createdAt: (g.createdAt as { toDate?: () => Date } | null)?.toDate?.() ?? g.createdAt }));
        await setCache(key, { at: Date.now(), items: got }).catch(() => {});
        if (live) setItems(withLocal(got));
      } catch (err) {
        if (!live) return;
        if (!saved) setItems(withLocal([]));
        if (!saved && !mine.length) setError(isQuotaError(err) && err instanceof Error ? err.message : 'โหลดประวัติไม่สำเร็จ ลองรีเฟรชหน้านี้');
      } finally {
        if (live) setLoading(false);
      }
    })();
    return () => {
      live = false;
    };
  }, [user.uid, history.keepMinutes]);

  const urls = useMemo(() => new Map(clips.map((c) => [c.id, URL.createObjectURL(c.blob)])), [clips]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);

  const q = search.trim().toLowerCase();
  const shown = items.filter((g) => !q || g.text.toLowerCase().includes(q) || g.voice.toLowerCase().includes(q));

  const remove = async (g: GenerationRecord) => {
    if (!window.confirm('ลบรายการนี้ถาวร?')) return;
    try {
      await deleteGenerationRecord(g.id, user.uid);
      await deleteClip(g.id).catch(() => {});
      setItems((prev) => prev.filter((x) => x.id !== g.id));
      setClips((prev) => prev.filter((x) => x.id !== g.id));
      await setCache(`history:${user.uid}`, { at: 0, items: items.filter((x) => x.id !== g.id) }).catch(() => {});
    } catch {
      setError('ลบไม่สำเร็จ ลองใหม่อีกครั้ง');
    }
  };

  const keep = history.keepMinutes >= 60 && history.keepMinutes % 60 === 0 ? `${history.keepMinutes / 60} ชั่วโมง` : `${history.keepMinutes} นาที`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl sm:text-5xl font-bold leading-tight">{history.title}</h1>
          <p className="text-[17px] text-zinc-300 mt-1">{history.sub.replace('{เวลา}', keep)}</p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-5 h-5 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาข้อความหรือเสียง"
            aria-label="ค้นหาประวัติ"
            className="w-full h-12 rounded-xl bg-panel pl-12 pr-4 text-base placeholder:text-zinc-500"
          />
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-2xl bg-red-500/20 text-red-100 px-5 py-3.5">
          {error}
        </p>
      )}

      {!loading && !error && shown.length === 0 && (
        <div className="rounded-[28px] bg-panel py-16 text-center space-y-5">
          <p className="text-xl">{q ? 'ไม่เจอข้อความนี้' : history.empty}</p>
          {!q && (
            <button type="button" onClick={() => onReuse('')} className="h-14 px-8 rounded-2xl bg-white text-black text-lg font-bold cursor-pointer">
              ไปสร้างเสียงแรก
            </button>
          )}
        </div>
      )}

      <ul className="space-y-3">
        {shown.map((g) => {
          const clip = clips.find((c) => c.id === g.id);
          const left = clip ? Math.ceil((clip.at + history.keepMinutes * 60_000 - now) / 60_000) : 0;
          const url = urls.get(g.id);
          return (
            <li key={g.id} className="rounded-[24px] bg-panel p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[15px] text-zinc-400">
                    <span className="text-white font-medium">{g.voice.replace(/^library:/, '').replace(/^(default|cloned)$/, 'เสียงเดิม')}</span> · {publicModelName(g.modelName)} · {formatThaiDate(g.createdAt)}
                  </p>
                  <p className="text-lg leading-relaxed mt-1 break-words whitespace-pre-line line-clamp-5">{g.text}</p>
                </div>
                <button type="button" onClick={() => void remove(g)} aria-label="ลบรายการนี้" className="w-11 h-11 -mr-2 -mt-1 shrink-0 grid place-items-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer">
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>

              {clip && url && left > 0 ? (
                <>
                  <WavePlayer blob={clip.blob} url={url} color={voiceColor(g.voice)} filename={`zgen-${g.id}.${audioExtension(clip.blob.type)}`} />
                  <p className={`text-[15px] ${left <= 10 ? 'text-yellow-200' : 'text-zinc-400'}`}>เสียงจะหายในอีก {left > 60 ? `${Math.floor(left / 60)} ชม. ${left % 60} นาที` : `${left} นาที`}</p>
                </>
              ) : (
                <div className="flex flex-wrap items-center gap-4">
                  <button type="button" onClick={() => onReuse(g.text)} className="h-12 px-5 rounded-xl bg-white/10 hover:bg-white/20 text-[15px] font-medium flex items-center gap-2 cursor-pointer">
                    <RotateCcw className="w-4 h-4" /> {history.reuse}
                  </button>
                  <span className="text-[15px] text-zinc-400">{history.expired}</span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};
