import React, { useEffect, useRef, useState } from 'react';
import { Download, Pause, Play } from 'lucide-react';

const BARS = 96;

async function readPeaks(blob: Blob): Promise<number[]> {
  const ctx = new AudioContext();
  try {
    const data = (await ctx.decodeAudioData(await blob.arrayBuffer())).getChannelData(0);
    const step = Math.max(1, Math.floor(data.length / BARS));
    const peaks = Array.from({ length: BARS }, (_, i) => {
      let max = 0;
      for (let j = i * step; j < (i + 1) * step && j < data.length; j += 8) max = Math.max(max, Math.abs(data[j]));
      return max;
    });
    const top = Math.max(...peaks, 0.01);
    return peaks.map((p) => p / top);
  } finally {
    void ctx.close();
  }
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** เครื่องเล่นพร้อมคลื่นเสียงจริงของไฟล์ กดที่คลื่นเพื่อเลื่อนตำแหน่ง */
export const WavePlayer: React.FC<{ blob?: Blob; url: string; filename: string; color?: string; autoPlay?: boolean }> = ({
  blob,
  url,
  filename,
  color,
  autoPlay,
}) => {
  const audio = useRef<HTMLAudioElement | null>(null);
  const wave = blob && blob.size < 5_000_000;
  const [peaks, setPeaks] = useState<number[]>([]);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    if (!blob || !wave) return;
    let live = true;
    readPeaks(blob)
      .then((p) => live && setPeaks(p))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [blob]);

  const progress = duration ? time / duration : 0;
  const toggle = () => {
    const el = audio.current;
    if (!el) return;
    if (el.paused) void el.play().catch(() => {});
    else el.pause();
  };

  return (
    <div className="flex items-center gap-3 sm:gap-4">
      <audio
        ref={audio}
        src={url}
        preload={blob ? 'metadata' : 'none'}
        autoPlay={autoPlay}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? 'หยุดชั่วคราว' : 'เล่นเสียง'}
        className="w-12 h-12 shrink-0 rounded-full grid place-items-center cursor-pointer"
        style={color ? { background: color, color: '#000' } : { background: 'var(--color-white)', color: 'var(--color-black)' }}
      >
        {playing ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
      </button>
      <div className="relative flex-1 min-w-0 h-12 rounded-lg has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-white">
        <div className="absolute inset-0 flex items-center gap-px sm:gap-0.5" aria-hidden="true">
          {wave ? (
            Array.from({ length: BARS }, (_, i) => (
              <span
                key={i}
                className={`flex-1 rounded-full ${i / BARS < progress ? 'wave-done' : ''}`}
                style={{
                  height: `${Math.max(6, (peaks[i] ?? 0.05) * 100)}%`,
                  background: i / BARS < progress ? color || 'var(--color-white)' : 'var(--color-zinc-600)',
                }}
              />
            ))
          ) : (
            <span className="w-full h-1.5 rounded-full bg-zinc-700 overflow-hidden">
              <span className="block h-full rounded-full wave-done" style={{ width: `${progress * 100}%`, background: color || 'var(--color-white)' }} />
            </span>
          )}
        </div>
        <input
          type="range"
          min={0}
          max={duration || 1}
          step={0.05}
          value={time}
          onChange={(e) => {
            if (audio.current) audio.current.currentTime = Number(e.target.value);
            setTime(Number(e.target.value));
          }}
          aria-label="เลื่อนตำแหน่งเสียง"
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
      </div>
      <span className="hidden sm:block text-[13px] text-zinc-400 tabular-nums whitespace-nowrap">
        {mmss(time)}{duration ? ` / ${mmss(duration)}` : ''}
      </span>
      <a
        href={url}
        download={filename}
        target={blob ? undefined : '_blank'}
        rel="noreferrer"
        aria-label="ดาวน์โหลดเสียง"
        className="w-11 h-11 shrink-0 rounded-full border border-white/10 hover:border-white/30 grid place-items-center text-zinc-200"
      >
        <Download className="w-4 h-4" />
      </a>
    </div>
  );
};
