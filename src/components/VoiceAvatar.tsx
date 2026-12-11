import React from 'react';
import { Loader2, Pause, Play } from 'lucide-react';
import { hashOf, voiceColor } from '../utils/voiceColor';

/** แผ่นเสียง: แผ่นสีประจำเสียงกับลายคลื่นดำ เข้าชุดกับโลโก้ */
export const VoiceAvatar: React.FC<{ id: string; size?: number }> = ({ id, size = 44 }) => {
  const h = hashOf(id);
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" aria-hidden="true" className="shrink-0">
      <rect width="44" height="44" rx="10" fill={voiceColor(id)} />
      {[0, 1, 2, 3, 4].map((i) => {
        const b = 5 + ((h >>> (i * 4)) % 11);
        return <rect key={i} x={9 + i * 5.6} y={22 - b} width="3.6" height={b * 2} rx="1" fill="#000" />;
      })}
    </svg>
  );
};

interface PreviewAvatarProps {
  id: string;
  name: string;
  state: 'idle' | 'loading' | 'playing';
  onToggle: () => void;
  size?: number;
}

/** แผ่นเสียงที่กดฟังตัวอย่างได้ */
export const PreviewAvatar: React.FC<PreviewAvatarProps> = ({ id, name, state, onToggle, size = 44 }) => (
  <button
    type="button"
    onClick={onToggle}
    aria-label={`${state === 'playing' ? 'หยุด' : 'ฟัง'}ตัวอย่างเสียง ${name}`}
    className="relative shrink-0 rounded-[10px] cursor-pointer group/av"
    style={{ width: size, height: size }}
  >
    <VoiceAvatar id={id} size={size} />
    <span
      className={`absolute inset-0 rounded-[10px] grid place-items-center text-[#000] transition-opacity ${
        state === 'idle' ? 'opacity-0 group-hover/av:opacity-100 group-focus-visible/av:opacity-100' : 'opacity-100'
      }`}
      style={{ background: voiceColor(id) }}
    >
      {state === 'loading' ? (
        <Loader2 className="w-5 h-5 animate-spin" />
      ) : state === 'playing' ? (
        <Pause className="w-5 h-5 fill-current" />
      ) : (
        <Play className="w-5 h-5 fill-current ml-0.5" />
      )}
    </span>
  </button>
);
