import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Mic2, X } from 'lucide-react';
import { ClonePanel } from '../components/ClonePanel';
import { VoiceAvatar } from '../components/VoiceAvatar';
import { type BrowserTab, VoiceBrowser } from '../components/VoiceBrowser';
import { VoiceStage } from '../components/VoiceStage';
import { WavePlayer } from '../components/WavePlayer';
import { buildVoices, modelPool, type VoiceItem, type VoicePool } from '../data/voices';
import { fetchUserGenerations } from '../services/firestoreService';
import { cancelJob, enqueue, retryJob, useQueue } from '../services/queue';
import { deleteMyVoice, liveClips, myVoices } from '../services/localStore';
import { listVoices, resolveAudio } from '../services/voiceLibrary';
import { useSite } from '../site/SiteContext';
import type { SharedVoice, TTSModel, UserProfile, VoiceProfile } from '../types/studio';
import { audioExtension, blobToDataUrl } from '../utils/audioUtils';
import { canAffordGeneration, countChars, isAdminEmail, publicModelName } from '../utils/studioLogic';
import { splitText } from '../utils/longText';
import { useNow } from '../utils/useNow';
import { usePreview } from '../utils/usePreview';
import { voiceColor } from '../utils/voiceColor';

interface StudioPageProps {
  user: UserProfile;
  models: TTSModel[];
  onGenerated?: () => void;
}

interface Prefs {
  modelId?: string;
  voice?: Partial<Record<VoicePool, string>>;
  speed?: number;
  pitch?: number;
  favorites?: string[];
}

interface Clip {
  id: string;
  /** มีเฉพาะคลิปที่เพิ่งสร้างในรอบนี้ */
  blob?: Blob;
  url: string;
  text: string;
  voiceName: string;
  modelName: string;
  when: Date;
}

function whenLabel(d: Date): string {
  const min = (Date.now() - d.getTime()) / 60000;
  if (min < 2) return 'เมื่อกี้';
  const today = new Date().toDateString() === d.toDateString();
  return today
    ? d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
}

export const draftKey = (uid: string) => `zgen:draft:${uid}`;
const prefsKey = (uid: string) => `zgen:prefs:${uid}`;
function loadPrefs(uid: string): Prefs {
  try {
    return (JSON.parse(localStorage.getItem(prefsKey(uid)) || '{}') as Prefs) || {};
  } catch {
    return {};
  }
}

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  low: string;
  high: string;
  show: string;
  neutral: number;
  onChange: (n: number) => void;
}

const Slider: React.FC<SliderProps> = (p) => (
  <div>
    <div className="flex items-center justify-between text-[15px] mb-1">
      <span className="text-zinc-200">{p.label}</span>
      <button
        type="button"
        onClick={() => p.onChange(p.neutral)}
        title="กลับเป็นค่าปกติ"
        className="text-zinc-400 hover:text-white tabular-nums cursor-pointer"
      >
        {p.show}
      </button>
    </div>
    <input
      type="range"
      aria-label={p.label}
      aria-valuetext={p.show}
      min={p.min}
      max={p.max}
      step={p.step}
      value={p.value}
      onChange={(e) => p.onChange(Number(e.target.value))}
      className="w-full h-8 accent-white cursor-pointer"
    />
    <div className="flex justify-between text-[13px] text-zinc-400">
      <span>{p.low}</span>
      <span>{p.high}</span>
    </div>
  </div>
);

export const StudioPage: React.FC<StudioPageProps> = ({ user, models, onGenerated }) => {
  const site = useSite();
  const now = useNow(30_000);
  const [prefs] = useState(() => loadPrefs(user.uid));
  const [modelId, setModelId] = useState(prefs.modelId || '');
  const [voiceByPool, setVoiceByPool] = useState<Partial<Record<VoicePool, string>>>(prefs.voice || {});
  const [speed, setSpeed] = useState(prefs.speed || 1);
  const [pitch, setPitch] = useState(prefs.pitch || 0);
  const [favorites, setFavorites] = useState<string[]>(prefs.favorites || []);

  const [text, setText] = useState(() => localStorage.getItem(draftKey(user.uid)) || '');
  const [shared, setShared] = useState<SharedVoice[]>([]);
  const [mine, setMine] = useState<VoiceProfile[]>([]);
  const [browser, setBrowser] = useState<BrowserTab | null>(null);
  const [error, setError] = useState('');
  const [past, setPast] = useState<Clip[]>([]);
  const { jobs, finished } = useQueue();
  const [openedAt] = useState(Date.now);
  const waiting = jobs.some((j) => j.resumeAt > 0);
  useNow(waiting ? 1000 : 60_000);
  const [panel, setPanel] = useState<'tune' | 'emotion' | null>(null);

  const preview = usePreview();
  const textarea = useRef<HTMLTextAreaElement | null>(null);
  const queueBox = useRef<HTMLElement | null>(null);
  const references = useRef(new Map<string, string>());

  const model = models.find((m) => m.id === modelId) || models.find((m) => m.id === site.studio.defaultVersion) || models.find((m) => m.isDefault) || models[0];
  const pool: VoicePool = model ? modelPool(model) : 'studio';
  const voices = useMemo(() => buildVoices(models, shared, mine, site.studio.hiddenVoices, site.studio.voiceEdits), [models, shared, mine, site.studio.hiddenVoices, site.studio.voiceEdits]);
  const shelfIds = pool === 'free' ? site.studio.shelfFree : site.studio.shelfV1;
  const poolVoices = voices.filter((v) => v.pool === pool);
  const voice =
    poolVoices.find((v) => v.id === voiceByPool[pool]) ||
    poolVoices.find((v) => v.id === shelfIds[0]) ||
    poolVoices[0];
  const poolNames = useMemo(() => {
    const names: Partial<Record<VoicePool, string>> = {};
    models.forEach((m) => {
      const p = modelPool(m);
      names[p] = names[p] || m.displayName;
    });
    return names;
  }, [models]);

  useEffect(() => {
    listVoices().then(setShared).catch(() => {});
  }, []);
  useEffect(() => {
    myVoices(user.uid).then(setMine).catch(() => {});
  }, [user.uid]);
  useEffect(() => {
    // เสียงที่ยังไม่หมดอายุ จับคู่กับข้อความในประวัติ รีเฟรชแล้วยังฟังได้
    Promise.all([liveClips(user.uid, site.history.keepMinutes), fetchUserGenerations(user.uid)])
      .then(([clips, records]) =>
        setPast(
          records.flatMap((g): Clip[] => {
            const c = clips.find((x) => x.id === g.id);
            return c
              ? [{
                  id: g.id,
                  blob: c.blob,
                  url: URL.createObjectURL(c.blob),
                  text: g.text,
                  voiceName: g.voice,
                  modelName: publicModelName(g.modelName),
                  when: new Date(c.at),
                }]
              : [];
          })
        )
      )
      .catch(() => {});
  }, [user.uid, site.history.keepMinutes]);
  useEffect(() => {
    try {
      localStorage.setItem(draftKey(user.uid), text);
    } catch {
      // เก็บร่างไม่ได้ก็ไม่เป็นไร
    }
  }, [user.uid, text]);
  useEffect(() => {
    try {
      const next: Prefs = { modelId, voice: voiceByPool, speed, pitch, favorites };
      localStorage.setItem(prefsKey(user.uid), JSON.stringify(next));
    } catch {
      // โหมดส่วนตัวเก็บไม่ได้ ก็แค่ไม่จำ
    }
  }, [user.uid, modelId, voiceByPool, speed, pitch, favorites]);

  const chars = countChars(text);
  const maxChars = model?.maxChars || 2000;
  const longest = Math.max(maxChars, site.limits.longChars);
  const tooLong = chars > longest;
  const pieces = chars > maxChars && !tooLong ? splitText(text, 1500).length : 1;
  const busy = jobs.some((j) => j.state !== 'fail');
  const stopped = site.limits.stop && !isAdminEmail(user.email);
  const wrongLanguage = Boolean(voice && !voice.thai && /[ก-๙]/.test(text));
  const canGenerate = Boolean(model && voice && text.trim() && !tooLong && !stopped);

  const pickVoice = (v: VoiceItem) => {
    preview.stop();
    setError('');
    setVoiceByPool((prev) => ({ ...prev, [v.pool]: v.id }));
    if (v.pool !== pool) {
      const m = models.find((x) => modelPool(x) === v.pool);
      if (m) setModelId(m.id);
    }
    setBrowser(null);
  };

  const insertTag = (tag: string) => {
    const el = textarea.current;
    const at = el?.selectionStart ?? text.length;
    const before = text.slice(0, at);
    const pad = before && !/\s$/.test(before) ? ' ' : '';
    setText(`${before}${pad}${tag} ${text.slice(el?.selectionEnd ?? at)}`);
    requestAnimationFrame(() => {
      const pos = at + pad.length + tag.length + 1;
      el?.focus();
      el?.setSelectionRange(pos, pos);
    });
  };

  /** ไฟล์เสียงต้นแบบ โหลดครั้งเดียวต่อเสียง */
  const referenceOf = async (v: VoiceItem): Promise<string | undefined> => {
    if (!v.audioUrl) return undefined;
    if (v.audioUrl.startsWith('data:')) return v.audioUrl;
    const hit = references.current.get(v.id);
    if (hit) return hit;
    const failed = 'โหลดเสียงนี้ไม่สำเร็จ กรุณาลองใหม่ หรือเลือกเสียงอื่น';
    let dataUrl = await resolveAudio(v.audioUrl).catch(() => '');
    if (!dataUrl.startsWith('data:')) {
      const res = dataUrl ? await fetch(dataUrl).catch(() => null) : null;
      if (!res?.ok) throw new Error(failed);
      dataUrl = await blobToDataUrl(await res.blob());
    }
    references.current.set(v.id, dataUrl);
    return dataUrl;
  };

  const generate = () => {
    if (!canGenerate || !model || !voice) return;
    const afford = canAffordGeneration({
      unlimited: user.unlimited,
      tokenBalance: user.tokenBalance,
      chars,
      costPerChar: model.costPerChar,
    });
    if (!afford.allowed) {
      setError(afford.reason || 'โทเค็นไม่เพียงพอ');
      return;
    }
    preview.stop();
    setError('');
    const native = voice.nativeVoiceId && model.voices.some((x) => x.voiceId === voice.nativeVoiceId) ? voice.nativeVoiceId : undefined;
    enqueue({
      uid: user.uid,
      email: user.email,
      modelId: model.id,
      modelName: model.displayName,
      text: text.trim(),
      voiceName: voice.name,
      cloned: voice.kind === 'mine',
      voice: pool === 'free' ? voice.id : native,
      reference: pool === 'studio' && !native ? () => referenceOf(voice) : undefined,
      referenceText: voice.referenceText || undefined,
      speed,
      pitch: pool === 'free' ? pitch : undefined,
      chunk: maxChars,
    });
    setTimeout(() => queueBox.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 50);
  };

  // สร้างเสร็จ: อัปเดตยอดโทเค็น
  const lastDone = finished[0]?.id;
  useEffect(() => {
    if (lastDone) onGenerated?.();
  }, [lastDone]);

  const deleteMine = (id: string) => {
    const p = mine.find((x) => x.id === id);
    if (!p || !window.confirm(`ลบเสียง "${p.name}" ถาวร?`)) return;
    setMine((prev) => prev.filter((x) => x.id !== id));
    if (!id.startsWith('tmp-')) {
      deleteMyVoice(p.id).catch(() => {
        setMine((prev) => [p, ...prev]);
        setError('ลบเสียงไม่สำเร็จ');
      });
    }
  };

  const sliders = (
    <>
      <Slider
        label="ความเร็ว"
        value={speed}
        min={0.5}
        max={2}
        step={0.05}
        low="ช้า"
        high="เร็ว"
        neutral={1}
        show={`${Number(speed.toFixed(2))} เท่า`}
        onChange={setSpeed}
      />
      {pool === 'free' && (
        <Slider
          label="ระดับเสียง"
          value={pitch}
          min={-30}
          max={30}
          step={1}
          low="ทุ้ม"
          high="แหลม"
          neutral={0}
          show={pitch === 0 ? 'ปกติ' : pitch > 0 ? `+${pitch}` : String(pitch)}
          onChange={setPitch}
        />
      )}
    </>
  );

  const step = (dir: -1 | 1) => {
    const list = poolVoices.filter((v) => v.lang === voice?.lang && v.id.startsWith('w-') === voice?.id.startsWith('w-'));
    const i = list.findIndex((v) => v.id === voice?.id);
    const next = list[(i + dir + list.length) % list.length];
    if (next) pickVoice(next);
  };

  const shelf = shelfIds
    .map((id) => poolVoices.find((v) => v.id === id))
    .filter((v): v is VoiceItem => Boolean(v));
  const colorOfName = (name: string) => voiceColor(voices.find((v) => v.name === name)?.id || name);

  const results: Clip[] = finished.filter((f) => f.uid === user.uid).map((f) => ({ ...f, when: new Date(f.at) }));

  /** ไทม์ไลน์: ที่เพิ่งสร้างในรอบนี้ ต่อด้วยของเก่าจากประวัติ */
  const clips: Clip[] = [
    ...results,
    ...past.filter((c) => !results.some((r) => r.id === c.id)),
  ]
    .filter((c) => now - c.when.getTime() < site.history.keepMinutes * 60_000)
    .slice(0, 8);

  const tool = (on: boolean) =>
    `shrink-0 h-11 px-4 rounded-full text-[15px] whitespace-nowrap cursor-pointer transition-colors ${
      on ? 'bg-white text-black font-medium' : 'bg-white/[0.08] text-zinc-200 hover:bg-white/[0.15]'
    }`;

  return (
    <div className="space-y-5 sm:space-y-6">
      {voice && (
        <div className="space-y-3">
          <VoiceStage
            voice={voice}
            state={preview.stateOf(voice.id)}
            failed={preview.failedId === voice.id}
            onPlay={() => preview.toggle(voice.id, voice.previewUrl)}
            onStep={step}
            onChange={() => setBrowser(voice.kind === 'mine' ? 'mine' : voice.id.startsWith('w-') ? 'world' : 'thai')}
          />
          <div className="flex items-center gap-2 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 py-1 [scrollbar-width:none]">
            {shelf.map((v) => {
              const on = v.id === voice.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => pickVoice(v)}
                  className={`shrink-0 h-12 pl-1.5 pr-4 rounded-2xl flex items-center gap-2.5 text-[15px] whitespace-nowrap cursor-pointer border-2 transition-colors ${
                    on ? 'border-white text-white' : 'border-transparent bg-white/[0.08] text-zinc-200 hover:bg-white/[0.15]'
                  }`}
                >
                  <VoiceAvatar id={v.id} size={34} />
                  {v.name}
                </button>
              );
            })}
            <button type="button" onClick={() => setBrowser('thai')} className="shrink-0 h-12 px-5 rounded-2xl bg-white/[0.08] hover:bg-white/[0.15] text-[15px] whitespace-nowrap cursor-pointer">
              ทั้งหมด {voices.length.toLocaleString()} เสียง
            </button>
            {poolNames.studio && site.studio.showMine && (
              <button type="button" onClick={() => setBrowser('mine')} className="shrink-0 h-12 px-5 rounded-2xl bg-white/[0.08] hover:bg-white/[0.15] text-[15px] whitespace-nowrap flex items-center gap-2 cursor-pointer">
                <Mic2 className="w-4 h-4" /> เสียงของฉัน
              </button>
            )}
          </div>
        </div>
      )}

      {/* เขียนบท */}
      <section className="rounded-[28px] bg-panel focus-within:bg-panel-high transition-colors" aria-label="ข้อความ">
        <div className="relative">
          <textarea
            ref={textarea}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                generate();
              }
            }}
            aria-label="ข้อความที่จะให้อ่าน"
            placeholder={site.studio.placeholder.replace('{เสียง}', voice?.name || 'เสียงนี้')}
            className="block w-full min-h-[128px] sm:min-h-[190px] [field-sizing:content] max-h-[60vh] resize-none bg-transparent px-5 sm:px-8 pt-6 sm:pt-7 pb-3 pr-16 text-xl sm:text-2xl leading-[1.75] text-white placeholder:text-zinc-500 focus:outline-none"
          />
          {text && (
            <button type="button" onClick={() => setText('')} aria-label="ล้างข้อความ" className="absolute top-4 right-4 w-11 h-11 grid place-items-center rounded-full text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {!text && (
          <div className="px-5 sm:px-8 pb-3 flex gap-x-6 overflow-x-auto whitespace-nowrap [scrollbar-width:none]">
            {site.studio.examples.filter((x) => x.label && x.text).map(({ label, text: body }) => (
              <button key={label} type="button" onClick={() => setText(body)} className="py-2 text-[15px] text-zinc-400 hover:text-white underline underline-offset-4 decoration-zinc-700 hover:decoration-white cursor-pointer">
                {label}
              </button>
            ))}
          </div>
        )}

        {stopped && (
          <p role="alert" className="mx-5 sm:mx-8 mb-4 rounded-2xl px-5 py-3.5 text-[15px] bg-yellow-400/20 text-yellow-100">{site.limits.stopMessage}</p>
        )}

        {(error || wrongLanguage) && (
          <p role="alert" className={`mx-5 sm:mx-8 mb-4 rounded-2xl px-5 py-3.5 text-[15px] ${error ? 'bg-red-500/20 text-red-100' : 'bg-yellow-400/20 text-yellow-100'}`}>
            {error || `เสียง ${voice?.name} อ่านภาษาไทยไม่ได้ กด "เปลี่ยนเสียง" แล้วเลือกจากแท็บเสียงไทย`}
          </p>
        )}

        {panel && (
          <div className="px-5 sm:px-8 pb-5">
            {panel === 'tune' ? (
              <div className="grid sm:grid-cols-2 gap-x-10 gap-y-5 max-w-2xl">{sliders}</div>
            ) : (
              <div className="flex flex-wrap gap-2" role="group" aria-label="ใส่อารมณ์ตรงเคอร์เซอร์">
                {site.studio.emotions.filter((t) => t.label && t.tag).map((t) => (
                  <button key={t.tag} type="button" onClick={() => insertTag(t.tag)} className={tool(false)}>
                    {t.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="px-4 sm:px-6 pb-4 sm:pb-6 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 sm:gap-2">
          <div className="flex items-center gap-2 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 [scrollbar-width:none]">
          <div className="shrink-0 flex p-1 rounded-full bg-black" role="radiogroup" aria-label="รุ่นเสียง">
            {models.map((m) => {
              const on = m.id === model?.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  title={m.note}
                  onClick={() => {
                    preview.stop();
                    setError('');
                    setPanel(null);
                    setModelId(m.id);
                  }}
                  className={`shrink-0 h-11 px-4 rounded-full text-[15px] whitespace-nowrap cursor-pointer transition-colors ${
                    on ? 'bg-white text-black font-semibold' : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  {m.displayName}
                </button>
              );
            })}
          </div>
          <button type="button" aria-expanded={panel === 'tune'} onClick={() => setPanel(panel === 'tune' ? null : 'tune')} className={tool(panel === 'tune')}>
            {speed === 1 && (pool !== 'free' || pitch === 0) ? 'ปรับเสียง' : `เร็ว ${Number(speed.toFixed(2))} เท่า`}
          </button>
          {pool === 'studio' && (
            <button type="button" aria-expanded={panel === 'emotion'} onClick={() => setPanel(panel === 'emotion' ? null : 'emotion')} className={tool(panel === 'emotion')}>
              ใส่อารมณ์
            </button>
          )}
          </div>
          <div className="flex items-center gap-2 sm:ml-auto">
          <span className={`shrink-0 px-2 text-[15px] tabular-nums ${tooLong ? 'text-red-300' : 'text-zinc-400'}`}>
            {chars.toLocaleString()} / {longest.toLocaleString()}
            {pieces > 1 && ` · แบ่ง ${pieces} ท่อน`}
            {model && model.costPerChar > 0 && !user.unlimited && ` · ${Math.ceil(chars * model.costPerChar).toLocaleString()} โทเค็น`}
          </span>
          <button
            type="button"
            onClick={() => generate()}
            disabled={!canGenerate}
            className="flex-1 sm:flex-none h-14 px-9 rounded-2xl bg-white hover:bg-zinc-200 active:scale-[0.98] disabled:bg-zinc-800 disabled:text-zinc-400 text-black text-lg font-bold flex items-center justify-center gap-3 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed transition"
          >
            {busy ? site.studio.buttonQueue : site.studio.button}
          </button>
          </div>
        </div>
      </section>

      {/* คิวที่กำลังทำ */}
      {jobs.length > 0 && (
        <section ref={queueBox} className="scroll-mb-24" aria-label="คิวสร้างเสียง">
          <ul className="space-y-2">
            {jobs.map((j) => {
              const left = Math.ceil((j.resumeAt - Date.now()) / 1000);
              const total = j.parts.length;
              return (
                <li key={j.id} className="relative rounded-[20px] bg-panel overflow-hidden">
                  <span aria-hidden="true" className="absolute inset-y-0 left-0 bg-white/[0.09] transition-[width] duration-500" style={{ width: `${(j.done / total) * 100}%` }} />
                  <div className="relative flex flex-wrap items-center gap-x-4 gap-y-2 p-4 sm:px-6">
                    <span className="flex items-center gap-1 h-6 w-6 shrink-0" aria-hidden="true" style={{ color: colorOfName(j.voiceName) }}>
                      {[0, 1, 2, 3].map((i) => (
                        <span key={i} className="w-1 h-full rounded-full bg-current" style={{ animation: j.state === 'work' && left <= 0 ? `zg-bar 0.45s ease-in-out ${i * 0.1}s infinite alternate` : undefined, transform: 'scaleY(0.4)' }} />
                      ))}
                    </span>
                    <div className="flex-1 min-w-[180px]">
                      <p className="truncate text-[17px]">{j.text}</p>
                      <p className={`text-[15px] ${j.state === 'fail' ? 'text-red-300' : 'text-zinc-400'}`} role={j.state === 'fail' ? 'alert' : undefined}>
                        {j.state === 'fail'
                          ? j.error
                          : j.state === 'wait'
                          ? `รอคิว · ${j.voiceName}`
                          : left > 0
                          ? `คนใช้เยอะ ทำต่อเองในอีก ${left} วินาที`
                          : `${j.voiceName} กำลังพูด`}
                        {total > 1 && ` · ${j.done} / ${total} ท่อน`}
                      </p>
                    </div>
                    {j.state === 'fail' && (
                      <button type="button" onClick={() => retryJob(j.id)} className="h-11 px-5 rounded-full bg-white text-black font-medium cursor-pointer">
                        {j.done > 0 ? 'ทำต่อ' : 'ลองใหม่'}
                      </button>
                    )}
                    <button type="button" onClick={() => cancelJob(j.id)} aria-label="ยกเลิก" className="w-11 h-11 -mr-2 grid place-items-center rounded-full text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer">
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          {busy && <p className="text-[15px] text-zinc-400 mt-2">เปลี่ยนหน้าในเว็บได้ แต่อย่าปิดหรือรีเฟรชแท็บนี้จนกว่าจะเสร็จ</p>}
        </section>
      )}

      {/* ไทม์ไลน์เสียงที่สร้าง */}
      {site.studio.showClips && clips.length > 0 && (
        <section className="pt-4" aria-label="เสียงที่สร้าง">
          <h2 className="text-2xl font-bold mb-1">{site.studio.clipsTitle}</h2>
          <p className="text-[15px] text-zinc-400 mb-6">เก็บไว้ {site.history.keepMinutes} นาทีแล้วหายเอง โหลดเก็บไว้ก่อนนะ</p>
          <ol>
            {clips.map((c, i) => {
              const color = colorOfName(c.voiceName);
              return (
                <li key={c.id} className="grid grid-cols-[18px_minmax(0,1fr)] sm:grid-cols-[92px_18px_minmax(0,1fr)] gap-x-4">
                  <time className="hidden sm:block text-right text-[15px] text-zinc-400 tabular-nums pt-0.5">{whenLabel(c.when)}</time>
                  <div className="relative" aria-hidden="true">
                    {i < clips.length - 1 && <span className="absolute left-1/2 top-2 bottom-0 -ml-px w-0.5 bg-zinc-800 translate-y-2" />}
                    <span className="relative block w-[18px] h-[18px] mt-1 rounded-[5px]" style={{ background: color }} />
                  </div>
                  <div className="pb-8 min-w-0">
                    <p className="text-[15px] text-zinc-400 mb-1">
                      <span className="text-white font-medium">{c.voiceName}</span> · {c.modelName}
                      <span className="sm:hidden"> · {whenLabel(c.when)}</span>
                    </p>
                    <p className="text-lg text-zinc-100 line-clamp-2 mb-3">{c.text}</p>
                    <WavePlayer
                      blob={c.blob}
                      url={c.url}
                      color={color}
                      filename={`zgen-${c.id}.${c.blob ? audioExtension(c.blob.type) : c.url.includes('.wav') ? 'wav' : 'mp3'}`}
                      autoPlay={c.id === lastDone && c.when.getTime() > openedAt}
                    />
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {browser && (
        <VoiceBrowser
          tab={browser}
          onTab={setBrowser}
          onClose={() => setBrowser(null)}
          voices={voices}
          poolNames={poolNames}
          selectedId={voice?.id || ''}
          onSelect={pickVoice}
          favorites={favorites}
          onToggleFavorite={(id) => setFavorites((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]))}
          onDeleteMine={deleteMine}
          clonePanel={
            <ClonePanel
              uid={user.uid}
              isAdmin={isAdminEmail(user.email)}
              onCreated={(p) => {
                setMine((prev) => [p, ...prev]);
                setVoiceByPool((prev) => ({ ...prev, studio: p.id }));
                const m = models.find((x) => modelPool(x) === 'studio');
                if (m) setModelId(m.id);
              }}
            />
          }
        />
      )}
    </div>
  );
};
