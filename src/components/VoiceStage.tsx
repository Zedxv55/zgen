import React from 'react';
import { ChevronLeft, ChevronRight, Crown, Loader2, Pause, Play } from 'lucide-react';
import type { VoiceItem } from '../data/voices';
import { usesLabel } from '../services/live';
import { hashOf, voiceColor } from '../utils/voiceColor';

interface VoiceStageProps {
  voice: VoiceItem;
  /** ใช้ไปแล้วกี่ครั้ง */
  uses?: number;
  state: 'idle' | 'loading' | 'playing';
  failed: boolean;
  onPlay: () => void;
  onStep: (dir: -1 | 1) => void;
  onChange: () => void;
}

const BARS = 44;

/** เวทีของเสียงที่เลือก: ทั้งแผ่นเป็นสีของเสียงนั้น คลื่นเปลี่ยนรูปตามเสียงและขยับตอนเล่น */
export const VoiceStage: React.FC<VoiceStageProps> = ({ voice, uses, state, failed, onPlay, onStep, onChange }) => {
  const h = hashOf(voice.id);
  const heights = Array.from({ length: BARS }, (_, i) => {
    const wave = Math.abs(Math.sin(i * 0.37 + (h % 13)) * Math.cos(i * 0.11 + (h % 7)));
    return 14 + wave * 66 + ((h >>> (i % 24)) & 15) * 1.2;
  });
  const color = voiceColor(voice.id);
  const desc = voice.desc || [voice.langName, voice.region].filter(Boolean).join(' · ');

  return (
    <section
      aria-label="เสียงที่เลือก"
      className="relative rounded-[28px] overflow-hidden on-color text-black transition-colors duration-500"
      style={{ backgroundColor: color }}
    >
      <div aria-hidden="true" className="absolute inset-y-0 right-0 w-[62%] items-center justify-end gap-[0.6%] px-6 hidden sm:flex">
        {heights.map((b, i) => (
          <span
            key={i}
            className="flex-1 max-w-[7px] rounded-full bg-black transition-[height] duration-500"
            style={{
              height: `${b}%`,
              opacity: 0.12 + (i / BARS) * 0.88,
              animation: state === 'playing' ? `zg-bar ${0.38 + (i % 5) * 0.09}s ease-in-out ${(i % 7) * 0.06}s infinite alternate` : undefined,
            }}
          />
        ))}
      </div>

      <div className="relative p-4 sm:p-8 flex sm:flex-col items-center sm:items-stretch justify-between gap-3 sm:gap-8">
        <div className="flex items-center gap-3.5 sm:gap-6 min-w-0">
          <button
            type="button"
            onClick={onPlay}
            aria-label={`${state === 'playing' ? 'หยุด' : 'ฟัง'}ตัวอย่างเสียง ${voice.name}`}
            className="w-14 h-14 sm:w-20 sm:h-20 shrink-0 rounded-full bg-black text-white grid place-items-center cursor-pointer hover:scale-105 active:scale-95 transition-transform focus-visible:outline-black"
          >
            {state === 'loading' ? (
              <Loader2 className="w-7 h-7 animate-spin" />
            ) : state === 'playing' ? (
              <Pause className="w-7 h-7 fill-current" />
            ) : (
              <Play className="w-7 h-7 fill-current ml-1" />
            )}
          </button>
          <div className="min-w-0">
            <p className="text-3xl sm:text-6xl font-bold leading-[1.25] flex items-center gap-3">
              <span className="truncate">{voice.name}</span>
              {voice.featured && <Crown className="w-6 h-6 sm:w-8 sm:h-8 shrink-0 fill-current" aria-label="เสียงเด่น" />}
            </p>
            <p className="text-base sm:text-lg truncate" aria-live="polite">
              {failed ? 'เล่นตัวอย่างไม่ได้ ลองอีกครั้ง' : [desc, uses ? usesLabel(uses) : ''].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button type="button" onClick={() => onStep(-1)} aria-label="เสียงก่อนหน้า" className="hidden sm:grid w-12 h-12 rounded-full bg-black/15 hover:bg-black/25 place-items-center cursor-pointer focus-visible:outline-black">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button type="button" onClick={() => onStep(1)} aria-label="เสียงถัดไป" className="hidden sm:grid w-12 h-12 rounded-full bg-black/15 hover:bg-black/25 place-items-center cursor-pointer focus-visible:outline-black">
            <ChevronRight className="w-6 h-6" />
          </button>
          <button type="button" onClick={onChange} className="h-12 px-5 rounded-full bg-black text-white text-base font-medium cursor-pointer hover:bg-zinc-800 focus-visible:outline-black">
            เปลี่ยน<span className="hidden sm:inline">เสียง</span>
          </button>
        </div>
      </div>
    </section>
  );
};
