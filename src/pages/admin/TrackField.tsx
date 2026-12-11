import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Loader2, Plus, Trash2 } from 'lucide-react';
import { PreviewAvatar } from '../../components/VoiceAvatar';
import { ALL_VOICES } from '../../data/voices';
import { listVoices, resolveAudio } from '../../services/voiceLibrary';
import type { CoverTrack } from '../../site/content';
import type { SharedVoice } from '../../types/studio';
import { usePreview } from '../../utils/usePreview';
import { readWave } from '../../utils/wave';

const mini = 'w-10 h-10 shrink-0 grid place-items-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer disabled:opacity-30';
const MAX = 10;

/** เลือกเสียงในไทม์ไลน์หน้าปก: เปลี่ยนเสียง เลื่อนจุดเริ่ม สลับลำดับ เพิ่ม ลบ */
export const TrackField: React.FC<{ value: CoverTrack[]; onChange: (v: CoverTrack[]) => void }> = ({ value, onChange }) => {
  const [shared, setShared] = useState<SharedVoice[]>([]);
  const [busy, setBusy] = useState(-1);
  const [error, setError] = useState('');
  const preview = usePreview();
  useEffect(() => {
    listVoices().then(setShared).catch(() => {});
  }, []);

  const infoOf = (id: string) => {
    const s = shared.find((v) => v.id === id);
    if (s) return { name: s.name, url: s.previewUrl || s.audioUrl, shared: true };
    const v = ALL_VOICES.find((x) => x.id === id);
    return v ? { name: v.name, url: v.previewUrl, shared: false } : null;
  };

  /** โหลดเสียงมาวาดคลื่นเก็บไว้เลย คนเข้าเว็บจะได้ไม่ต้องโหลดทุกเสียง */
  const make = async (id: string, at: number): Promise<CoverTrack | null> => {
    const v = infoOf(id);
    if (!v) return null;
    const wave = await readWave(await resolveAudio(v.url));
    return { voice: id, at, ...wave, name: v.shared ? v.name : '', url: v.shared ? v.url : '' };
  };
  const pick = async (i: number, id: string) => {
    setBusy(i);
    setError('');
    try {
      const t = await make(id, value[i]?.at ?? (value.length * 0.7) % 4);
      if (t) onChange(i < value.length ? value.map((x, j) => (j === i ? t : x)) : [...value, t]);
    } catch {
      setError('โหลดเสียงนี้ไม่สำเร็จ ลองใหม่หรือเลือกเสียงอื่น');
    } finally {
      setBusy(-1);
    }
  };
  const swap = (i: number, j: number) => {
    const next = [...value];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  const options = (
    <>
      {shared.length > 0 && (
        <optgroup label="เสียงในคลังของคุณ">
          {shared.map((v) => (
            <option key={v.id} value={v.id}>{v.name}</option>
          ))}
        </optgroup>
      )}
      <optgroup label="zgen v1">
        {ALL_VOICES.filter((v) => v.pool === 'studio').map((v) => (
          <option key={v.id} value={v.id}>{v.name}</option>
        ))}
      </optgroup>
      <optgroup label="zgen free">
        {ALL_VOICES.filter((v) => v.pool === 'free').map((v) => (
          <option key={v.id} value={v.id}>{v.name}{v.thai ? '' : ` (${v.langName})`}</option>
        ))}
      </optgroup>
    </>
  );

  return (
    <div>
      <p className="text-[15px]">เสียงในไทม์ไลน์</p>
      <p className="text-sm text-zinc-400 mb-1.5">เลือกเสียงได้ทุกเสียง ลากแถบเพื่อเลื่อนจุดเริ่ม</p>
      <ul className="space-y-1.5">
        {value.map((t, i) => {
          const v = infoOf(t.voice);
          const name = v?.name || t.name || t.voice;
          return (
            <li key={`${t.voice}-${i}`} className="rounded-xl bg-white/[0.06] p-2.5 space-y-2">
              <div className="flex items-center gap-2">
                <PreviewAvatar id={t.voice} name={name} size={40} state={preview.stateOf(`${t.voice}-${i}`)} onToggle={() => preview.toggle(`${t.voice}-${i}`, t.url || v?.url || '')} />
                <select value={t.voice} disabled={busy >= 0} onChange={(e) => void pick(i, e.target.value)} aria-label={`เสียงแถวที่ ${i + 1}`} className="flex-1 min-w-0 h-10 rounded-lg bg-black px-3 cursor-pointer">
                  {!v && <option value={t.voice}>{name}</option>}
                  {options}
                </select>
                {busy === i && <Loader2 className="w-5 h-5 animate-spin shrink-0" aria-label="กำลังโหลดเสียง" />}
                <button type="button" className={mini} disabled={i === 0} aria-label={`เลื่อน ${name} ขึ้น`} onClick={() => swap(i, i - 1)}><ArrowUp className="w-4 h-4" /></button>
                <button type="button" className={mini} disabled={i === value.length - 1} aria-label={`เลื่อน ${name} ลง`} onClick={() => swap(i, i + 1)}><ArrowDown className="w-4 h-4" /></button>
                <button type="button" className={mini} aria-label={`ลบ ${name}`} onClick={() => onChange(value.filter((_, j) => j !== i))}><Trash2 className="w-4 h-4" /></button>
              </div>
              <label className="flex items-center gap-3 px-1 text-sm text-zinc-400">
                <span className="shrink-0 tabular-nums w-24">เริ่มวิที่ {t.at.toFixed(1)}</span>
                <input type="range" min={0} max={10} step={0.1} value={t.at} onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, at: Number(e.target.value) } : x)))} className="flex-1 accent-white cursor-pointer" />
              </label>
            </li>
          );
        })}
      </ul>
      {error && <p role="alert" className="mt-2 text-sm text-red-300">{error}</p>}
      {value.length < MAX && (
        <button type="button" disabled={busy >= 0} onClick={() => void pick(value.length, ALL_VOICES.find((v) => !value.some((t) => t.voice === v.id))?.id || 'builtin-liam')} className="mt-2 h-11 px-4 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] text-[15px] flex items-center gap-2 cursor-pointer disabled:opacity-50">
          <Plus className="w-4 h-4" /> เพิ่มเสียง
        </button>
      )}
    </div>
  );
};
