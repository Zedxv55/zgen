import React, { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { Moon, Sun } from 'lucide-react';

type Theme = 'dark' | 'light';

// index.html ตั้งคลาสให้ก่อนวาดหน้า (กันจอกะพริบ) ตรงนี้จึงอ่านจาก <html> อย่างเดียว
const KEY = 'zgen:theme';
const listeners = new Set<() => void>();
const root = document.documentElement;
const current = (): Theme => (root.classList.contains('light') ? 'light' : 'dark');

function apply(theme: Theme) {
  root.classList.toggle('light', theme === 'light');
  root.classList.toggle('dark', theme === 'dark');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#ffffff' : '#000000');
  listeners.forEach((f) => f());
}

/** ธีมที่แอดมินตั้ง ใช้กับคนที่ยังไม่เคยกดเลือกเอง */
export function applyDefaultTheme(theme: string) {
  try {
    if (localStorage.getItem(KEY)) return;
  } catch {
    /* อ่านไม่ได้ ก็ใช้ค่าที่แอดมินตั้ง */
  }
  const next: Theme = theme === 'light' ? 'light' : 'dark';
  if (next !== current()) apply(next);
}

// เปลี่ยนในแท็บอื่น (รวมถึงหน้าตัวอย่างในแอดมิน) ให้เปลี่ยนตาม
window.addEventListener('storage', (e) => {
  if (e.key === KEY) apply(e.newValue === 'light' ? 'light' : 'dark');
});

const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};

function toggle(e: React.MouseEvent<HTMLButtonElement>) {
  const next: Theme = current() === 'light' ? 'dark' : 'light';
  try {
    localStorage.setItem(KEY, next);
  } catch {
    /* เบราว์เซอร์ไม่ให้บันทึก ก็ยังสลับได้จนกว่าจะปิดหน้า */
  }
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return apply(next);

  // สีใหม่แผ่เป็นวงกลมออกจากปุ่ม
  const box = e.currentTarget.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const change = document.startViewTransition(() => flushSync(() => apply(next)));
  void change.ready
    .then(() =>
      root.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 450, easing: 'ease-in-out', pseudoElement: '::view-transition-new(root)' }
      )
    )
    .catch(() => {});
}

/** ปุ่มสลับธีมสว่าง/มืด */
export const ThemeButton: React.FC<{ label?: boolean; className?: string }> = ({ label, className = '' }) => {
  const light = useSyncExternalStore(subscribe, current) === 'light';
  const Icon = light ? Moon : Sun;
  const name = light ? 'เปลี่ยนเป็นธีมมืด' : 'เปลี่ยนเป็นธีมสว่าง';
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={name}
      title={name}
      className={`h-11 rounded-xl text-[13px] text-zinc-400 hover:text-white flex items-center justify-center gap-1.5 cursor-pointer ${
        label ? 'w-full' : 'w-11'
      } ${className}`}
    >
      <Icon className={label ? 'w-4 h-4' : 'w-5 h-5'} />
      {label && (light ? 'มืด' : 'สว่าง')}
    </button>
  );
};
