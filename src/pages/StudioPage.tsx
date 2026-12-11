import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Crown, Library, Loader2, Mic2, X } from 'lucide-react';
import { ClonePanel } from '../components/ClonePanel';
import { PreviewAvatar, VoiceAvatar } from '../components/VoiceAvatar';
import { type BrowserTab, VoiceBrowser } from '../components/VoiceBrowser';
import { WavePlayer } from '../components/WavePlayer';
import { buildVoices, modelPool, type VoiceItem, type VoicePool } from '../data/voices';
import {
  deleteVoiceProfile,
  fetchSharedVoices,
  fetchVoiceProfiles,
  saveGenerationRecord,
} from '../services/firestoreService';
import { RateLimitError, requestSpeechGeneration } from '../services/ttsClient';
import type { SharedVoice, TTSModel, UserProfile, VoiceProfile } from '../types/studio';
import { audioExtension, blobToDataUrl } from '../utils/audioUtils';
import { canAffordGeneration, countChars, EMOTION_TAGS, isAdminEmail } from '../utils/studioLogic';
import { usePreview } from '../utils/usePreview';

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

interface Result {
  id: string;
  blob: Blob;
  url: string;
  text: string;
  voiceName: string;
  modelName: string;
}

const KEEP_RESULTS = 8;
const FIRST_VOICE: Record<VoicePool, string> = { studio: 'builtin-liam', free: 'th-01' };
const SHELF: Record<VoicePool, string[]> = {
  studio: ['builtin-liam', 'builtin-atlas', 'builtin-saga', 'builtin-sabrina', 'builtin-cecily', 'builtin-bram'],
  free: ['th-01', 'th-06', 'th-04', 'th-05', 'th-07', 'th-03'],
};
const EXAMPLES: Array<[string, string]> = [
  ['เปิดคลิปสั้น', 'รู้ไหมว่ามีสิ่งหนึ่งที่คุณทำทุกวัน แต่ไม่เคยสังเกตเลย วันนี้จะเล่าให้ฟังภายในหนึ่งนาที'],
  [
    'เล่าเรื่องลึกลับ',
    'คืนนั้นฝนตกหนัก ไฟทั้งหมู่บ้านดับลงพร้อมกัน แล้วเสียงเคาะประตูก็ดังขึ้น ทั้งที่บ้านหลังนั้นไม่มีใครอยู่มาสิบปีแล้ว',
  ],
  ['โฆษณาร้านค้า', 'กาแฟดีๆ ไม่ต้องรอวันหยุด แวะมาชิมแก้วแรกของวันได้ที่ร้านเรา เปิดตั้งแต่เจ็ดโมงเช้า'],
];

const prefsKey = (uid: string) => `zgen:prefs:${uid}`;
function loadPrefs(uid: string): Prefs {
  try {
    return (JSON.parse(localStorage.getItem(prefsKey(uid)) || '{}') as Prefs) || {};
  } catch {
    return {};
  }
}

const describe = (v: VoiceItem) => v.desc || [v.langName, v.region].filter(Boolean).join(' · ');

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
    <div className="flex items-center justify-between text-sm mb-1.5">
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
      className="w-full h-6 accent-amber-500 cursor-pointer"
    />
    <div className="flex justify-between text-xs text-zinc-500">
      <span>{p.low}</span>
      <span>{p.high}</span>
    </div>
  </div>
);

export const StudioPage: React.FC<StudioPageProps> = ({ user, models, onGenerated }) => {
  const [prefs] = useState(() => loadPrefs(user.uid));
  const [modelId, setModelId] = useState(prefs.modelId || '');
  const [voiceByPool, setVoiceByPool] = useState<Record<VoicePool, string>>({ ...FIRST_VOICE, ...prefs.voice });
  const [speed, setSpeed] = useState(prefs.speed || 1);
  const [pitch, setPitch] = useState(prefs.pitch || 0);
  const [favorites, setFavorites] = useState<string[]>(prefs.favorites || []);

  const [text, setText] = useState('');
  const [shared, setShared] = useState<SharedVoice[]>([]);
  const [mine, setMine] = useState<VoiceProfile[]>([]);
  const [browser, setBrowser] = useState<BrowserTab | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [results, setResults] = useState<Result[]>([]);

  const preview = usePreview();
  const textarea = useRef<HTMLTextAreaElement | null>(null);
  const references = useRef(new Map<string, string>());

  const model = models.find((m) => m.id === modelId) || models.find((m) => m.isDefault) || models[0];
  const pool: VoicePool = model ? modelPool(model) : 'studio';
  const voices = useMemo(() => buildVoices(models, shared, mine), [models, shared, mine]);
  const poolVoices = voices.filter((v) => v.pool === pool);
  const voice =
    poolVoices.find((v) => v.id === voiceByPool[pool]) ||
    poolVoices.find((v) => v.id === FIRST_VOICE[pool]) ||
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
    fetchSharedVoices().then(setShared).catch(() => {});
  }, []);
  useEffect(() => {
    fetchVoiceProfiles(user.uid).then(setMine).catch(() => {});
  }, [user.uid]);
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);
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
  const tooLong = chars > maxChars;
  const wrongLanguage = Boolean(voice && !voice.thai && /[ก-๙]/.test(text));
  const canGenerate = Boolean(model && voice && text.trim() && !tooLong && !generating && cooldown === 0);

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
    const res = await fetch(v.audioUrl).catch(() => null);
    if (!res?.ok) throw new Error('โหลดเสียงนี้ไม่สำเร็จ กรุณาลองใหม่ หรือเลือกเสียงอื่น');
    const dataUrl = await blobToDataUrl(await res.blob());
    references.current.set(v.id, dataUrl);
    return dataUrl;
  };

  const generate = async () => {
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
    setGenerating(true);
    const input = text.trim();
    const started = Date.now();
    const record = {
      uid: user.uid,
      userEmail: user.email,
      modelId: model.id,
      modelName: model.displayName,
      text: input,
      voice: voice.name.slice(0, 120),
      isCloned: voice.kind === 'mine',
    };
    try {
      const native =
        voice.nativeVoiceId && model.voices.some((x) => x.voiceId === voice.nativeVoiceId)
          ? voice.nativeVoiceId
          : undefined;
      const reference = pool === 'studio' && !native ? await referenceOf(voice) : undefined;
      const res = await requestSpeechGeneration({
        modelId: model.id,
        text: input,
        voice: pool === 'free' ? voice.id : native,
        referenceAudioBase64: reference,
        referenceText: reference ? voice.referenceText || undefined : undefined,
        speed,
        pitch: pool === 'free' ? pitch : undefined,
      });
      const result: Result = {
        id: res.id,
        blob: res.audioBlob,
        url: res.audioObjectUrl,
        text: input,
        voiceName: voice.name,
        modelName: model.displayName,
      };
      results.slice(KEEP_RESULTS - 1).forEach((r) => URL.revokeObjectURL(r.url));
      setResults((prev) => [result, ...prev.slice(0, KEEP_RESULTS - 1)]);
      void saveGenerationRecord({
        ...record,
        id: res.id,
        chars: res.chars,
        cost: res.cost,
        status: 'success',
        durationMs: res.durationMs,
        audioBlob: res.audioBlob,
      }).catch(() => {});
      onGenerated?.();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'สร้างเสียงไม่สำเร็จ';
      setError(message);
      if (err instanceof RateLimitError) {
        setCooldown(err.retryAfterSec);
      } else {
        void saveGenerationRecord({
          ...record,
          id: `gen_${Date.now().toString(36)}`,
          chars,
          cost: 0,
          status: 'error',
          durationMs: Date.now() - started,
          error: message.slice(0, 900),
        }).catch(() => {});
      }
    } finally {
      setGenerating(false);
    }
  };

  const deleteMine = (id: string) => {
    const p = mine.find((x) => x.id === id);
    if (!p || !window.confirm(`ลบเสียง "${p.name}" ถาวร?`)) return;
    setMine((prev) => prev.filter((x) => x.id !== id));
    if (!id.startsWith('tmp-')) {
      deleteVoiceProfile(p.id, p.storagePath).catch(() => {
        setMine((prev) => [p, ...prev]);
        setError('ลบเสียงไม่สำเร็จ');
      });
    }
  };

  const shelf = SHELF[pool]
    .map((id) => poolVoices.find((v) => v.id === id))
    .filter((v): v is VoiceItem => Boolean(v));
  const [latest, ...older] = results;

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

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_350px] lg:min-h-screen">
      <section className="px-4 sm:px-8 py-5 sm:py-8 flex flex-col gap-5 min-w-0">
        {/* ชั้นเสียง: เลือกเสียงเด่นได้เลยไม่ต้องเปิดคลัง */}
        <div className="flex gap-2">
          <div className="flex gap-2 overflow-x-auto flex-1 min-w-0 rounded-full [scrollbar-width:none]">
          {shelf.map((v) => {
            const on = v.id === voice?.id;
            return (
              <button
                key={v.id}
                type="button"
                aria-pressed={on}
                onClick={() => pickVoice(v)}
                className={`shrink-0 flex items-center gap-2 h-11 pl-1.5 pr-4 rounded-full border whitespace-nowrap text-sm cursor-pointer transition-colors ${
                  on
                    ? 'border-amber-400/70 bg-amber-400/10 text-white'
                    : 'border-white/10 text-zinc-300 hover:border-white/25 hover:text-white'
                }`}
              >
                <span className="rounded-full overflow-hidden">
                  <VoiceAvatar id={v.id} featured={v.featured} size={32} />
                </span>
                {v.name}
                {v.featured && <Crown className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />}
              </button>
            );
          })}
          </div>
          <button
            type="button"
            onClick={() => setBrowser('thai')}
            className="shrink-0 flex items-center gap-2 h-11 px-4 rounded-full bg-zinc-100 hover:bg-white text-sm font-medium text-zinc-950 whitespace-nowrap cursor-pointer"
          >
            <Library className="w-4 h-4" />
            {voices.length.toLocaleString()} เสียง
          </button>
        </div>

        {/* พื้นที่เขียนบท */}
        <div className="flex-1 flex flex-col rounded-2xl bg-[#12151B] border border-white/[0.08] focus-within:border-white/20 transition-colors min-h-[320px] lg:min-h-[420px]">
          <div className="relative flex-1 flex">
            <textarea
              ref={textarea}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  void generate();
                }
              }}
              aria-label="ข้อความที่จะให้อ่าน"
              placeholder="พิมพ์หรือวางข้อความที่อยากให้อ่าน..."
              className="flex-1 w-full resize-none bg-transparent p-5 sm:p-7 pr-14 sm:pr-16 text-lg sm:text-xl leading-[1.8] text-white placeholder:text-zinc-500 focus:outline-none"
            />
            {text && (
              <button
                type="button"
                onClick={() => setText('')}
                aria-label="ล้างข้อความ"
                className="absolute top-3 right-3 w-10 h-10 grid place-items-center rounded-full text-zinc-500 hover:text-white hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {!text && (
            <div className="px-5 sm:px-7 pb-5 flex flex-wrap items-center gap-2">
              <span className="text-sm text-zinc-500 mr-1">ลองเริ่มจาก</span>
              {EXAMPLES.map(([label, body]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setText(body)}
                  className="h-9 px-3.5 rounded-full border border-white/10 text-[13px] text-zinc-300 hover:text-white hover:border-white/25 cursor-pointer"
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {pool === 'studio' && text && (
            <div className="px-5 sm:px-7 pb-4 flex flex-wrap gap-2" role="group" aria-label="ใส่อารมณ์ตรงเคอร์เซอร์">
              {EMOTION_TAGS.map((t) => (
                <button
                  key={t.tag}
                  type="button"
                  onClick={() => insertTag(t.tag)}
                  className="h-9 px-3.5 rounded-full bg-white/[0.05] hover:bg-white/10 text-[13px] text-zinc-300 hover:text-white cursor-pointer"
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}

          {(error || wrongLanguage) && (
            <p
              role="alert"
              className={`mx-5 sm:mx-7 mb-4 rounded-lg px-4 py-3 text-sm ${
                error ? 'bg-red-500/10 text-red-200' : 'bg-amber-500/10 text-amber-200'
              }`}
            >
              {error || `เสียง ${voice?.name} อ่านภาษาไทยไม่ได้ เลือกเสียงจากแท็บ "เสียงไทย" แทน`}
            </p>
          )}

          <div className="sticky bottom-0 z-10 rounded-b-2xl bg-[#12151B] border-t border-white/[0.08] px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
            <p className={`text-[13px] tabular-nums ${tooLong ? 'text-red-300' : 'text-zinc-400'}`}>
              {chars.toLocaleString()} / {maxChars.toLocaleString()}
              <span className="hidden sm:inline"> ตัวอักษร</span>
              {model &&
                model.costPerChar > 0 &&
                !user.unlimited &&
                ` · ใช้ ${Math.ceil(chars * model.costPerChar).toLocaleString()} โทเค็น`}
            </p>
            <button
              type="button"
              onClick={() => void generate()}
              disabled={!canGenerate}
              className="h-12 px-7 rounded-full bg-amber-500 hover:bg-amber-400 disabled:bg-zinc-800 disabled:text-zinc-400 text-zinc-950 text-[15px] font-semibold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              {generating && <Loader2 className="w-4 h-4 animate-spin" />}
              {generating ? 'กำลังสร้างเสียง' : cooldown > 0 ? `รออีก ${cooldown} วินาที` : 'สร้างเสียง'}
            </button>
          </div>
        </div>

        {latest && (
          <div className="rounded-2xl bg-[#12151B] border border-white/[0.08] p-4 sm:p-5 space-y-4">
            <div>
              <p className="text-sm text-zinc-200 truncate">{latest.text}</p>
              <p className="text-[13px] text-zinc-400 mb-3">
                {latest.voiceName} · {latest.modelName}
              </p>
              <WavePlayer
                key={latest.id}
                blob={latest.blob}
                url={latest.url}
                filename={`zgen-${latest.id}.${audioExtension(latest.blob.type)}`}
                autoPlay
              />
            </div>
            {older.length > 0 && (
              <details className="border-t border-white/[0.08] pt-3">
                <summary className="text-sm text-zinc-300 hover:text-white cursor-pointer">
                  ก่อนหน้านี้ {older.length} รายการ
                </summary>
                <div className="divide-y divide-white/[0.06]">
                  {older.map((r) => (
                    <div key={r.id} className="py-4">
                      <p className="text-sm text-zinc-300 truncate mb-2">
                        {r.voiceName}: {r.text}
                      </p>
                      <WavePlayer
                        blob={r.blob}
                        url={r.url}
                        filename={`zgen-${r.id}.${audioExtension(r.blob.type)}`}
                      />
                    </div>
                  ))}
                </div>
              </details>
            )}
          </div>
        )}
      </section>

      {/* แผงตั้งค่า */}
      <aside
        aria-label="ตั้งค่าเสียง"
        className="order-first lg:order-none bg-[#0F1218] border-b lg:border-b-0 lg:border-l border-white/[0.08] px-4 sm:px-8 lg:px-6 py-4 lg:py-8 space-y-4 lg:space-y-7 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto"
      >
        <div>
          <h2 className="hidden lg:block text-sm text-zinc-400 mb-2">รุ่น</h2>
          <div className="grid grid-cols-2 lg:grid-cols-1 gap-2" role="radiogroup" aria-label="รุ่นเสียง">
            {models.map((m) => {
              const on = m.id === model?.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    preview.stop();
                    setError('');
                    setModelId(m.id);
                  }}
                  className={`text-left rounded-xl border px-4 py-2.5 lg:py-3 cursor-pointer transition-colors ${
                    on ? 'border-amber-400/70 bg-amber-400/[0.08]' : 'border-white/10 hover:border-white/25'
                  }`}
                >
                  <span className="block text-[15px] font-semibold text-white">{m.displayName}</span>
                  {m.note && <span className="hidden lg:block text-[13px] text-zinc-400 mt-0.5">{m.note}</span>}
                </button>
              );
            })}
          </div>
        </div>

        {voice && (
          <div>
            <h2 className="hidden lg:block text-sm text-zinc-400 mb-2">เสียง</h2>
            <div className="flex items-center gap-3 rounded-xl border border-white/10 p-3">
              <PreviewAvatar
                id={voice.id}
                name={voice.name}
                featured={voice.featured}
                state={preview.stateOf(voice.id)}
                onToggle={() => preview.toggle(voice.id, voice.previewUrl)}
                size={48}
              />
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold text-white flex items-center gap-1.5">
                  {voice.featured && <Crown className="w-4 h-4 shrink-0 text-amber-400" aria-hidden="true" />}
                  <span className="truncate">{voice.name}</span>
                </p>
                <p className="text-[13px] text-zinc-400 truncate">
                  {preview.failedId === voice.id ? 'เล่นตัวอย่างไม่ได้ ลองอีกครั้ง' : describe(voice)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBrowser(voice.kind === 'mine' ? 'mine' : voice.id.startsWith('w-') ? 'world' : 'thai')}
                className="h-11 px-3.5 rounded-full bg-white/[0.07] hover:bg-white/[0.13] text-sm text-white flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <ArrowLeftRight className="w-4 h-4" /> เปลี่ยน
              </button>
            </div>
            {poolNames.studio && (
              <button
                type="button"
                onClick={() => setBrowser('mine')}
                className="mt-1.5 py-2 text-sm text-zinc-300 hover:text-white flex items-center gap-2 cursor-pointer"
              >
                <Mic2 className="w-4 h-4" /> ใช้เสียงของฉันเอง
              </button>
            )}
          </div>
        )}

        <div className="hidden lg:block space-y-5">{sliders}</div>
        <details className="lg:hidden text-sm">
          <summary className="text-zinc-300 cursor-pointer py-1">
            {pool === 'free' ? 'ปรับความเร็วและระดับเสียง' : 'ปรับความเร็ว'}
          </summary>
          <div className="space-y-4 pt-3">{sliders}</div>
        </details>
      </aside>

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
          onToggleFavorite={(id) =>
            setFavorites((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]))
          }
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
