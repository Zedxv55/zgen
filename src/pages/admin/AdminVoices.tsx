import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Crown, Eye, EyeOff, Loader2, RotateCcw, Trash2, Upload } from 'lucide-react';
import { PreviewAvatar } from '../../components/VoiceAvatar';
import { VoiceRecorder } from '../../components/VoiceRecorder';
import { requestSpeechGeneration } from '../../services/ttsClient';
import { addVoice, isPermissionError, listVoices, removeVoice, resolveAudio, setPreview, updateVoice } from '../../services/voiceLibrary';
import type { SharedVoice } from '../../types/studio';
import { blobToDataUrl } from '../../utils/audioUtils';
import { bestClip } from '../../utils/bestClip';
import { BUILTIN_VOICE_SCRIPT } from '../../utils/studioLogic';
import { saveSite, useSetSite, useSite } from '../../site/SiteContext';
import { usePreview } from '../../utils/usePreview';
import { RulesHelp } from './RulesHelp';

interface Job {
  id: number;
  name: string;
  step: string;
  state: 'work' | 'done' | 'fail';
}

const nameFromFile = (f: string) =>
  f
    .replace(/\.[^.]+$/, '')
    .replace(/[_\-[\](){}]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 30) || 'เสียงใหม่';

const ORDER_STEP = 1;

/** โคลนเสียงเข้าระบบ: ลากไฟล์มาวางแล้วจบ ระบบตัด ตั้งชื่อ และทำเสียงตัวอย่างให้เอง */
export const AdminVoices: React.FC<{ onError: (m: string) => void }> = ({ onError }) => {
  const [voices, setVoices] = useState<SharedVoice[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [script, setScript] = useState('');
  const [allowed, setAllowed] = useState(false);
  const [needRules, setNeedRules] = useState(false);
  const [over, setOver] = useState(false);
  const [remaking, setRemaking] = useState('');
  const input = useRef<HTMLInputElement | null>(null);
  const nextOrder = useRef(1);
  const jobNo = useRef(0);
  const preview = usePreview();
  const site = useSite();
  const setSite = useSetSite();
  const crowned = (id: string) => site.studio.voiceEdits.some((e) => e.id === id && e.crown);

  /** เสียงที่อยู่ในไทม์ไลน์หน้าปกเปลี่ยนหรือถูกลบ */
  const saveTracks = async (tracks: typeof site.cover.tracks) => {
    const next = { ...site, cover: { ...site.cover, tracks } };
    setSite(next);
    await saveSite(next).catch(() => {});
  };

  /** มงกุฎเก็บในเนื้อหาเว็บ ที่เดียวกับเสียงอื่นๆ */
  const toggleCrown = async (v: SharedVoice) => {
    const rest = site.studio.voiceEdits.filter((e) => e.id !== v.id);
    const next = {
      ...site,
      studio: { ...site.studio, voiceEdits: crowned(v.id) ? rest : [...rest, { id: v.id, name: '', desc: '', crown: true }] },
    };
    setSite(next);
    try {
      await saveSite(next);
    } catch (err) {
      setSite(site);
      if (isPermissionError(err)) setNeedRules(true);
      else onError('บันทึกมงกุฎไม่สำเร็จ');
    }
  };

  useEffect(() => {
    listVoices(true)
      .then((v) => {
        setVoices(v);
        nextOrder.current = Math.max(0, ...v.map((x) => x.order)) + ORDER_STEP;
      })
      .catch((err) => (isPermissionError(err) ? setNeedRules(true) : onError('โหลดคลังเสียงไม่สำเร็จ')));
  }, [onError]);

  const makePreview = async (v: SharedVoice, dataUrl?: string) => {
    const res = await requestSpeechGeneration({
      modelId: 'zgen-v1',
      text: BUILTIN_VOICE_SCRIPT,
      referenceAudioBase64: dataUrl || (await resolveAudio(v.audioUrl)),
      referenceText: v.referenceText || undefined,
    });
    const previewUrl = await setPreview(v.id, res.audioBlob, v.previewUrl);
    setVoices((prev) => prev.map((x) => (x.id === v.id ? { ...x, previewUrl } : x)));
    if (site.cover.tracks.some((t) => t.voice === v.id)) await saveTracks(site.cover.tracks.map((t) => (t.voice === v.id ? { ...t, url: previewUrl } : t)));
  };

  const addOne = async (file: Blob, name: string) => {
    const id = ++jobNo.current;
    const set = (patch: Partial<Job>) => setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, ...patch } : j)));
    setJobs((prev) => [{ id, name, step: 'กำลังหาช่วงเสียงที่ดีที่สุด', state: 'work' }, ...prev]);
    let saved: SharedVoice | null = null;
    try {
      const clip = await bestClip(file);
      set({ step: 'กำลังบันทึกเข้าคลัง' });
      saved = await addVoice({
        name,
        // บทพูดใช้ได้เมื่อไม่ได้ตัดเสียง ไม่อย่างนั้นข้อความจะไม่ตรงกับเสียง
        script: clip.trimmed ? '' : script.trim(),
        wav: clip.wav,
        seconds: clip.seconds,
        order: nextOrder.current++,
      });
      const voice = saved;
      setVoices((prev) => [...prev, voice]);
      set({ step: 'กำลังทำเสียงตัวอย่าง' });
      await makePreview(voice, await blobToDataUrl(clip.wav));
      set({ step: 'พร้อมใช้แล้ว', state: 'done' });
    } catch (err) {
      if (isPermissionError(err)) setNeedRules(true);
      set({
        state: saved ? 'done' : 'fail',
        step: saved
          ? 'เข้าคลังแล้ว แต่ทำเสียงตัวอย่างไม่สำเร็จ กดทำใหม่ได้'
          : isPermissionError(err)
          ? 'ฐานข้อมูลยังไม่อนุญาต'
          : err instanceof Error
          ? err.message
          : 'เพิ่มไม่สำเร็จ',
      });
    }
  };

  const addFiles = async (files: FileList | File[]) => {
    for (const f of Array.from(files)) await addOne(f, nameFromFile(f.name));
  };

  const patch = async (v: SharedVoice, p: Partial<Pick<SharedVoice, 'name' | 'description' | 'enabled' | 'order'>>) => {
    const before = voices;
    setVoices((prev) => prev.map((x) => (x.id === v.id ? { ...x, ...p } : x)));
    try {
      await updateVoice(v.id, p);
    } catch {
      setVoices(before);
      onError('บันทึกไม่สำเร็จ');
    }
  };

  const move = async (i: number, dir: -1 | 1) => {
    const a = voices[i];
    const b = voices[i + dir];
    if (!a || !b) return;
    const next = [...voices];
    next[i] = { ...b, order: a.order };
    next[i + dir] = { ...a, order: b.order };
    setVoices(next);
    try {
      await Promise.all([updateVoice(a.id, { order: b.order }), updateVoice(b.id, { order: a.order })]);
    } catch {
      setVoices(voices);
      onError('จัดลำดับไม่สำเร็จ');
    }
  };

  const remove = async (v: SharedVoice) => {
    if (!window.confirm(`ลบเสียง "${v.name}" ถาวร? ผู้ใช้จะเลือกเสียงนี้ไม่ได้อีก`)) return;
    try {
      await removeVoice(v);
      if (site.cover.tracks.some((t) => t.voice === v.id)) await saveTracks(site.cover.tracks.filter((t) => t.voice !== v.id));
      setVoices((prev) => prev.filter((x) => x.id !== v.id));
    } catch {
      onError('ลบไม่สำเร็จ');
    }
  };

  const remake = async (v: SharedVoice) => {
    setRemaking(v.id);
    try {
      await makePreview(v);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ทำเสียงตัวอย่างไม่สำเร็จ');
    } finally {
      setRemaking('');
    }
  };

  const icon = 'w-11 h-11 grid place-items-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer disabled:opacity-30';

  return (
    <div className="space-y-8">
      {needRules && <RulesHelp feature="คลังเสียง" />}

      <section className="space-y-4">
        <label className="flex items-center gap-3 text-[15px] cursor-pointer">
          <input type="checkbox" checked={allowed} onChange={(e) => setAllowed(e.target.checked)} className="w-5 h-5 accent-white" />
          เสียงที่จะใส่เป็นของฉัน หรือเจ้าของเสียงอนุญาตแล้ว
        </label>
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            if (allowed) void addFiles(e.dataTransfer.files);
          }}
          className={`rounded-[28px] border-2 border-dashed p-8 sm:p-12 text-center transition-colors ${
            !allowed ? 'border-white/15 opacity-50' : over ? 'border-white bg-white/10' : 'border-white/30'
          }`}
        >
          <Upload className="w-10 h-10 mx-auto mb-4" aria-hidden="true" />
          <p className="text-2xl sm:text-3xl font-bold">วางไฟล์เสียงตรงนี้</p>
          <p className="text-zinc-400 mt-2">ไฟล์เสียงหรือวิดีโอแบบไหนก็ได้ ใส่ทีเดียวหลายไฟล์ได้ ระบบตัดช่วงที่ดีที่สุดให้เอง</p>
          <input ref={input} type="file" multiple accept="audio/*,video/*" className="hidden" onChange={(e) => {
            if (e.target.files) void addFiles(e.target.files);
            e.target.value = '';
          }} />
          <button type="button" disabled={!allowed} onClick={() => input.current?.click()} className="mt-6 h-14 px-8 rounded-2xl bg-white text-black text-lg font-bold cursor-pointer disabled:cursor-not-allowed">
            เลือกไฟล์
          </button>
        </div>

        <details className="rounded-2xl bg-panel p-5">
          <summary className="cursor-pointer text-[15px]">อัดเสียงสด หรือใส่บทพูดด้วย</summary>
          <div className="mt-4 space-y-4">
            <textarea
              value={script}
              onChange={(e) => setScript(e.target.value)}
              rows={3}
              maxLength={2000}
              aria-label="บทพูดในคลิป"
              placeholder="บทพูดในคลิป ไม่ใส่ก็ได้ ถ้าใส่เสียงจะเหมือนขึ้น (ใช้กับคลิปที่ยาวไม่เกิน 20 วินาที)"
              className="w-full rounded-xl bg-black p-4 text-base placeholder:text-zinc-500"
            />
            {allowed && <VoiceRecorder onRecorded={(b) => void addOne(b, `เสียงอัด ${new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}`)} onError={onError} />}
          </div>
        </details>

        {jobs.length > 0 && (
          <ul className="space-y-2" aria-live="polite">
            {jobs.map((j) => (
              <li key={j.id} className="flex items-center gap-3 rounded-xl bg-panel px-4 py-3 text-[15px]">
                {j.state === 'work' ? <Loader2 className="w-5 h-5 animate-spin" /> : j.state === 'done' ? <Check className="w-5 h-5" /> : <span className="w-5 text-center text-red-300">!</span>}
                <span className="font-medium truncate">{j.name}</span>
                <span className={j.state === 'fail' ? 'text-red-300' : 'text-zinc-400'}>{j.step}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="text-2xl font-bold mb-4">เสียงในคลัง {voices.length > 0 && voices.length}</h2>
        {voices.length === 0 && !needRules && <p className="text-zinc-400">ยังไม่มีเสียงที่เพิ่มเอง วางไฟล์ข้างบนได้เลย</p>}
        <ul className="space-y-2">
          {voices.map((v, i) => (
            <li key={v.id} className={`flex flex-wrap items-center gap-3 rounded-2xl bg-panel p-3 ${v.enabled ? '' : 'opacity-60'}`}>
              <PreviewAvatar id={v.id} name={v.name} size={52} state={preview.stateOf(v.id)} onToggle={() => preview.toggle(v.id, v.previewUrl || v.audioUrl)} />
              <div className="flex-1 min-w-[180px] space-y-1">
                <input
                  defaultValue={v.name}
                  aria-label="ชื่อเสียง"
                  maxLength={80}
                  onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== v.name && void patch(v, { name: e.target.value.trim() })}
                  className="w-full bg-transparent text-lg font-semibold rounded-lg px-2 -mx-2 hover:bg-white/[0.06] focus:bg-black focus:outline-none"
                />
                <input
                  defaultValue={v.description}
                  aria-label="คำอธิบายเสียง"
                  placeholder="เพิ่มคำอธิบาย"
                  maxLength={120}
                  onBlur={(e) => e.target.value.trim() !== v.description && void patch(v, { description: e.target.value.trim() })}
                  className="w-full bg-transparent text-[15px] text-zinc-400 placeholder:text-zinc-500 rounded-lg px-2 -mx-2 hover:bg-white/[0.06] focus:bg-black focus:outline-none"
                />
              </div>
              <div className="flex items-center">
                <button type="button" className={icon} aria-pressed={crowned(v.id)} aria-label={`มงกุฎ ${v.name}`} title="ติดมงกุฎ" onClick={() => void toggleCrown(v)}>
                  <Crown className={`w-5 h-5 ${crowned(v.id) ? 'text-gold fill-current' : ''}`} />
                </button>
                <button type="button" className={icon} disabled={i === 0} onClick={() => void move(i, -1)} aria-label={`เลื่อน ${v.name} ขึ้น`}><ArrowUp className="w-5 h-5" /></button>
                <button type="button" className={icon} disabled={i === voices.length - 1} onClick={() => void move(i, 1)} aria-label={`เลื่อน ${v.name} ลง`}><ArrowDown className="w-5 h-5" /></button>
                <button type="button" className={icon} disabled={remaking === v.id} onClick={() => void remake(v)} aria-label={`ทำเสียงตัวอย่าง ${v.name} ใหม่`} title="ทำเสียงตัวอย่างใหม่">
                  {remaking === v.id ? <Loader2 className="w-5 h-5 animate-spin" /> : <RotateCcw className="w-5 h-5" />}
                </button>
                <button type="button" className={icon} onClick={() => void patch(v, { enabled: !v.enabled })} aria-label={v.enabled ? `ซ่อน ${v.name}` : `แสดง ${v.name}`} title={v.enabled ? 'ซ่อนจากผู้ใช้' : 'แสดงให้ผู้ใช้'}>
                  {v.enabled ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
                </button>
                <button type="button" className={icon} onClick={() => void remove(v)} aria-label={`ลบ ${v.name}`}><Trash2 className="w-5 h-5" /></button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
