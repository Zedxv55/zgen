import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import waves from '../data/sampleWaves.json';
import { ALL_VOICES } from '../data/voices';
import { resolveAudio } from '../services/voiceLibrary';
import { useSite } from '../site/SiteContext';
import { voiceColor } from '../utils/voiceColor';

type Wave = { sec: number; peaks: number[] };
const WAVES = waves as Record<string, Wave>;

const Bars: React.FC<{ peaks: number[] }> = ({ peaks }) => (
  <svg viewBox={`0 0 ${peaks.length * 4} 100`} preserveAspectRatio="none" className="w-full h-full" aria-hidden="true">
    {peaks.map((p, i) => (
      <rect key={i} x={i * 4} y={50 - p * 0.42} width="2.4" height={p * 0.84} fill="#000" />
    ))}
  </svg>
);

/** ไทม์ไลน์เสียงบนหน้าปก: คลิปจริงของแต่ละเสียง กดแล้วได้ยินเลย */
export const CoverTimeline: React.FC = () => {
  const root = useRef<HTMLDivElement | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(-1);
  const { cover, studio } = useSite();

  const tracks = cover.tracks.flatMap((t) => {
    const v = ALL_VOICES.find((x) => x.id === t.voice);
    const stock = WAVES[t.voice.replace(/^builtin-/, '')];
    const sec = t.sec || stock?.sec || 0;
    const peaks = t.peaks ? t.peaks.split(',').map(Number) : stock?.peaks || [];
    const name = studio.voiceEdits.find((e) => e.id === t.voice)?.name || t.name || v?.name || '';
    const url = t.url || v?.previewUrl || '';
    return sec > 0 && name && url ? [{ id: t.voice, at: t.at, sec, peaks, name, url }] : [];
  });
  // วินาทีทั้งหมดบนไทม์ไลน์ พอดีกับเสียงที่จบช้าสุด
  const LENGTH = Math.max(6, Math.ceil(Math.max(0, ...tracks.map((t) => t.at + t.sec))));
  const tickEvery = LENGTH > 16 ? 4 : 2;
  const current = tracks[playing];
  const startAt = current?.at ?? -1;

  // เข็มเดินเองตอนว่าง และเดินตามเสียงจริงตอนเล่น (เขียนลง CSS ตรงๆ ไม่ต้อง render ใหม่ทุกเฟรม)
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (startAt < 0 && still) {
      el.style.setProperty('--t', String(LENGTH));
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = startAt >= 0 ? startAt + (audio.current?.currentTime || 0) : ((now - start) / 1000) % (LENGTH + 1.5);
      el.style.setProperty('--t', Math.min(t, LENGTH).toFixed(3));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [startAt, LENGTH]);

  useEffect(() => () => audio.current?.pause(), []);

  const toggle = (i: number) => {
    audio.current?.pause();
    if (playing === i) {
      setPlaying(-1);
      return;
    }
    const el = new Audio();
    audio.current = el;
    const stop = () => audio.current === el && setPlaying(-1);
    el.onended = stop;
    el.onerror = stop;
    setPlaying(i);
    resolveAudio(tracks[i].url)
      .then((src) => {
        if (audio.current !== el) return;
        el.src = src;
        return el.play();
      })
      .catch(stop);
  };

  if (!tracks.length) return null;

  return (
    <div ref={root} className="relative select-none" style={{ ['--t' as string]: 0 }}>
      <div className="flex overflow-hidden text-[13px] text-zinc-500 tabular-nums pb-2" aria-hidden="true">
        {Array.from({ length: Math.ceil(LENGTH / tickEvery) }, (_, i) => i * tickEvery).map((s) => (
          <span key={s} className="shrink-0 border-l border-zinc-700 pl-1.5" style={{ width: `${(tickEvery / LENGTH) * 100}%` }}>
            0:{String(s).padStart(2, '0')}
          </span>
        ))}
      </div>

      <div className="relative space-y-1.5 sm:space-y-2">
        {tracks.map(({ id, at, sec, peaks, name }, i) => {
          const color = voiceColor(id);
          const on = playing === i;
          const label = (
            <span className="flex items-center gap-2 pl-3 sm:pl-4 pr-3 shrink-0 max-w-full w-[104px] sm:w-[150px] text-[#000]">
              {on ? <Pause className="w-4 h-4 fill-current shrink-0" /> : <Play className="w-4 h-4 fill-current shrink-0" />}
              <span className="text-[15px] sm:text-lg font-semibold truncate">{name}</span>
            </span>
          );
          const body = (
            <>
              {label}
              <span className="flex-1 min-w-0 h-full py-1.5 pr-3">
                <Bars peaks={peaks} />
              </span>
            </>
          );
          return (
            <div key={`${id}-${i}`} className="relative h-11 sm:h-[54px]">
              <button
                type="button"
                onClick={() => toggle(i)}
                aria-label={`${on ? 'หยุด' : 'ฟัง'}เสียง ${name}`}
                className="absolute inset-y-0 rounded-lg overflow-hidden cursor-pointer transition-opacity duration-300 group"
                style={{ left: `${(at / LENGTH) * 100}%`, width: `${(sec / LENGTH) * 100}%`, opacity: playing >= 0 && !on ? 0.3 : 1 }}
              >
                <span
                  className="absolute inset-0 flex items-center opacity-[var(--wait,0.45)] group-hover:opacity-80 transition-opacity"
                  style={{ background: color }}
                >
                  {body}
                </span>
                <span
                  aria-hidden="true"
                  className="absolute inset-0 flex items-center"
                  style={{
                    background: color,
                    clipPath: `inset(0 calc(100% - clamp(0%, (var(--t) - ${at}) / ${sec} * 100%, 100%)) 0 0)`,
                  }}
                >
                  {body}
                </span>
              </button>
            </div>
          );
        })}
        <div
          aria-hidden="true"
          className="absolute -top-8 bottom-0 w-0.5 bg-white pointer-events-none"
          style={{ left: `calc(var(--t) / ${LENGTH} * 100%)` }}
        >
          <span className="absolute -top-1 -left-[5px] w-3 h-3 bg-white rounded-full" />
        </div>
      </div>
    </div>
  );
};
