import React from 'react';
import { Loader2, Pause, Play } from 'lucide-react';

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  // กระจายค่า ให้รหัสที่ใกล้กัน (th-01, th-02) ได้สีต่างกัน
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return (h ^ (h >>> 13)) >>> 0;
}

/** รูปแทนเสียง: แถบคลื่นเสียงที่ไม่ซ้ำกัน สร้างจากรหัสเสียง */
export const VoiceAvatar: React.FC<{ id: string; featured?: boolean; size?: number }> = ({ id, featured, size = 44 }) => {
  const h = hash(id);
  const hue = featured ? 42 : h % 360;
  const bars = [0, 1, 2, 3, 4].map((i) => 7 + ((h >>> (i * 4)) % 14));
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" aria-hidden="true" className="shrink-0 rounded-[13px]">
      <rect width="44" height="44" fill={`hsl(${hue} ${featured ? 70 : 32}% ${featured ? 26 : 22}%)`} />
      {bars.map((b, i) => (
        <rect key={i} x={8 + i * 6} y={22 - b} width="3.4" height={b * 2} rx="1.7" fill={`hsl(${hue} ${featured ? 90 : 55}% 72%)`} />
      ))}
    </svg>
  );
};

interface PreviewAvatarProps {
  id: string;
  name: string;
  featured?: boolean;
  state: 'idle' | 'loading' | 'playing';
  onToggle: () => void;
  size?: number;
}

/** รูปแทนเสียงที่กดฟังตัวอย่างได้ */
export const PreviewAvatar: React.FC<PreviewAvatarProps> = ({ id, name, featured, state, onToggle, size = 44 }) => (
  <button
    type="button"
    onClick={(e) => {
      e.stopPropagation();
      onToggle();
    }}
    aria-label={`${state === 'playing' ? 'หยุด' : 'ฟัง'}ตัวอย่างเสียง ${name}`}
    className="relative shrink-0 rounded-[13px] cursor-pointer group/av focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
    style={{ width: size, height: size }}
  >
    <VoiceAvatar id={id} featured={featured} size={size} />
    <span
      className={`absolute inset-0 rounded-[13px] flex items-center justify-center text-white transition-opacity ${
        state === 'idle' ? 'bg-black/45 opacity-0 group-hover/av:opacity-100 group-focus-visible/av:opacity-100 [@media(hover:none)]:opacity-100 [@media(hover:none)]:bg-black/25' : 'bg-black/55 opacity-100'
      }`}
    >
      {state === 'loading' ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : state === 'playing' ? (
        <Pause className="w-4 h-4 fill-current" />
      ) : (
        <Play className="w-4 h-4 fill-current ml-0.5" />
      )}
    </span>
  </button>
);
