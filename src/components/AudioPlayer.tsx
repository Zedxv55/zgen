import React, { useEffect, useRef, useState } from 'react';
import { Download, Pause, Play } from 'lucide-react';

interface AudioPlayerProps {
  src: string;
  downloadFilename?: string;
  label?: string;
  compact?: boolean;
  /** ปิดปุ่มดาวน์โหลด เช่น เสียงในคลังกลางที่ให้ฟังได้แต่ไม่ให้โหลดไฟล์ต้นแบบ */
  allowDownload?: boolean;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const mins = Math.floor(sec / 60);
  const secs = Math.floor(sec % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  src,
  downloadFilename = 'zgen.mp3',
  label,
  compact = false,
  allowDownload = true,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, [src]);

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      try {
        await el.play();
        setPlaying(true);
      } catch {
        setPlaying(false);
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = Number(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = next;
    }
    setCurrentTime(next);
  };

  const handleDownload = async () => {
    try {
      const res = await fetch(src);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = downloadFilename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      const a = document.createElement('a');
      a.href = src;
      a.download = downloadFilename;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
    }
  };

  return (
    <div
      className={`bg-[#101012] border border-white/[0.08] rounded-xl ${
        compact ? 'p-3' : 'p-4'
      } space-y-2.5`}
    >
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onEnded={() => setPlaying(false)}
      />

      {label && <p className="text-xs text-zinc-400 truncate">{label}</p>}

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? 'หยุดชั่วคราว' : 'เล่นเสียง'}
          className="w-10 h-10 shrink-0 rounded-lg bg-brand-500 text-zinc-950 hover:bg-brand-400 transition-colors flex items-center justify-center cursor-pointer"
        >
          {playing ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
        </button>

        <div className="flex-1 min-w-0 flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={duration || 100}
            step={0.05}
            value={currentTime}
            onChange={handleSeek}
            aria-label="เลื่อนตำแหน่งเสียง"
            className="w-full accent-brand-500 h-1.5 bg-zinc-800 rounded-lg cursor-pointer"
          />
          <span className="text-xs font-mono tabular-nums text-zinc-400 whitespace-nowrap shrink-0">
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>
        </div>

        {allowDownload && (
        <button
          type="button"
          onClick={handleDownload}
          aria-label="ดาวน์โหลด MP3"
          className="px-3 py-2 text-xs font-medium text-zinc-200 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">ดาวน์โหลด MP3</span>
        </button>
        )}
      </div>
    </div>
  );
};
