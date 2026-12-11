import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import waves from '../data/sampleWaves.json';
import { BUILTIN_VOICES } from '../utils/studioLogic';
import { voiceColor } from '../utils/voiceColor';

type Wave = { sec: number; peaks: number[] };
const WAVES = waves as Record<string, Wave>;

const LENGTH = 13; // วินาทีทั้งหมดบนไทม์ไลน์
const TRACKS: Array<{ key: string; at: number }> = [
  { key: 'liam', at: 0 },
  { key: 'saga', at: 2.6 },
  { key: 'bram', at: 1.1 },
  { key: 'atlas', at: 3.9 },
  { key: 'sabrina', at: 0.5 },
  { key: 'lucian', at: 3.1 },
];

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
  const [playing, setPlaying] = useState('');

  // เข็มเดินเองตอนว่าง และเดินตามเสียงจริงตอนเล่น (เขียนลง CSS ตรงๆ ไม่ต้อง render ใหม่ทุกเฟรม)
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const track = TRACKS.find((t) => t.key === playing);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!track && still) {
      el.style.setProperty('--t', String(LENGTH));
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = track ? track.at + (audio.current?.currentTime || 0) : ((now - start) / 1000) % (LENGTH + 1.5);
      el.style.setProperty('--t', Math.min(t, LENGTH).toFixed(3));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  useEffect(() => () => audio.current?.pause(), []);

  const toggle = (key: string) => {
    audio.current?.pause();
    if (playing === key) {
      setPlaying('');
      return;
    }
    const voice = BUILTIN_VOICES.find((v) => v.id === `builtin-${key}`);
    const el = new Audio(voice?.previewUrl);
    audio.current = el;
    el.onended = () => audio.current === el && setPlaying('');
    el.onerror = () => audio.current === el && setPlaying('');
    setPlaying(key);
    el.play().catch(() => setPlaying(''));
  };

  return (
    <div ref={root} className="relative select-none" style={{ ['--t' as string]: 0 }}>
      <div className="flex justify-between text-[13px] text-zinc-500 tabular-nums pb-2" aria-hidden="true">
        {[0, 2, 4, 6, 8, 10, 12].map((s) => (
          <span key={s} className="border-l border-zinc-700 pl-1.5" style={{ width: `${100 / 6.5}%` }}>
            0:{String(s).padStart(2, '0')}
          </span>
        ))}
      </div>

      <div className="relative space-y-1.5 sm:space-y-2">
        {TRACKS.map(({ key, at }) => {
          const { sec, peaks } = WAVES[key];
          const id = `builtin-${key}`;
          const voice = BUILTIN_VOICES.find((v) => v.id === id);
          const color = voiceColor(id);
          const on = playing === key;
          const label = (
            <span className="flex items-center gap-2 pl-3 sm:pl-4 pr-3 shrink-0 w-[104px] sm:w-[150px] text-[#000]">
              {on ? <Pause className="w-4 h-4 fill-current shrink-0" /> : <Play className="w-4 h-4 fill-current shrink-0" />}
              <span className="text-[15px] sm:text-lg font-semibold truncate">{voice?.name}</span>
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
            <div key={key} className="relative h-11 sm:h-[54px]">
              <button
                type="button"
                onClick={() => toggle(key)}
                aria-label={`${on ? 'หยุด' : 'ฟัง'}เสียง ${voice?.name}`}
                className="absolute inset-y-0 rounded-lg overflow-hidden cursor-pointer transition-opacity duration-300 group"
                style={{ left: `${(at / LENGTH) * 100}%`, width: `${(sec / LENGTH) * 100}%`, opacity: playing && !on ? 0.3 : 1 }}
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
