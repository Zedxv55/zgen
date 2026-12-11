import React from 'react';
import { Loader2, Pause, Play } from 'lucide-react';
import { CoverTimeline } from '../components/CoverTimeline';
import { ThemeButton } from '../components/ThemeButton';
import { Logo } from '../components/Logo';
import { ALL_VOICE_COUNT } from '../data/voices';
import { moreThan, type SiteStats } from '../services/siteStats';
import { useSite } from '../site/SiteContext';
import { usePreview } from '../utils/usePreview';
import { voiceColor } from '../utils/voiceColor';

interface LoginPageProps {
  onLogin: () => void;
  loading: boolean;
  error?: string;
  announcement?: string;
  stats: SiteStats | null;
}

const JOBS: Array<{ job: string; id: string; voice: string; url: string }> = [
  { job: 'เล่าเรื่อง', id: 'builtin-atlas', voice: 'Atlas', url: '/voices/atlas.mp3?v=2' },
  { job: 'คลิปสั้น', id: 'th-06', voice: 'ใบเฟิร์น', url: '/api/voice-preview/th-06' },
  { job: 'อ่านข่าว', id: 'th-03', voice: 'กวิน', url: '/api/voice-preview/th-03' },
  { job: 'โฆษณา', id: 'th-07', voice: 'เจตน์', url: '/api/voice-preview/th-07' },
  { job: 'สอนหนังสือ', id: 'th-11', voice: 'ครูภูมิ', url: '/api/voice-preview/th-11' },
  { job: 'พากย์การ์ตูน', id: 'th-08', voice: 'มะลิ', url: '/api/voice-preview/th-08' },
];

const GoogleIcon = () => (
  <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
    <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
  </svg>
);

/** ตัวเลขผู้ใช้จริงกับไทม์ไลน์การใช้งาน 14 วัน (นับจากฐานข้อมูล ดู services/siteStats.ts) */
const Usage: React.FC<{ stats: SiteStats; showChars: boolean }> = ({ stats, showChars }) => {
  const floor = moreThan(stats.users);
  const top = Math.max(...stats.days, 1);
  const dayOf = (i: number) => {
    const d = new Date(stats.at * 1000);
    d.setDate(d.getDate() - (stats.days.length - 1 - i));
    return d;
  };
  return (
    <section className="px-5 sm:px-10 py-20 sm:py-28 grid lg:grid-cols-[auto_1fr] gap-x-20 gap-y-12 items-end">
      <div>
        <p className="text-xl sm:text-2xl text-zinc-300">{floor ? 'มีคนใช้จริงแล้วมากกว่า' : 'มีคนใช้จริงแล้ว'}</p>
        <p className="font-bold leading-[1.15] tabular-nums whitespace-nowrap">
          <span className="text-[clamp(96px,15vw,220px)]">{(floor || stats.users).toLocaleString()}</span>
          <span className="text-4xl sm:text-5xl ml-4">คน</span>
        </p>
        {showChars && stats.chars > 0 && (
          <p className="mt-2 text-xl sm:text-2xl text-zinc-300">
            <span className="block font-bold text-white text-[clamp(44px,6vw,84px)] leading-[1.25] tabular-nums">{stats.chars.toLocaleString()}</span>
            ตัวอักษรที่สร้างทั้งหมด
          </p>
        )}
        <p className="mt-2 text-lg text-zinc-400">สร้างเสียงสำเร็จไปแล้ว {stats.clips.toLocaleString()} ครั้ง</p>
      </div>
      <figure className="min-w-0">
        <div className="flex items-end gap-1 sm:gap-2 h-44 sm:h-60">
          {stats.days.map((n, i) => (
            <div key={i} className="group flex-1 h-full flex flex-col justify-end items-center">
              <span className="text-[13px] text-zinc-400 tabular-nums mb-1.5">{n > 0 ? n.toLocaleString() : ''}</span>
              <span
                className={`w-full rounded-t-md ${i === stats.days.length - 1 ? 'bg-white' : 'bg-zinc-600'}`}
                style={{ height: `${Math.max(1.5, (n / top) * 82)}%` }}
              />
            </div>
          ))}
        </div>
        <figcaption className="flex justify-between border-t border-zinc-700 pt-2 text-sm text-zinc-400">
          <span>{dayOf(0).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}</span>
          <span>การใช้งานต่อวัน</span>
          <span>{dayOf(stats.days.length - 1).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}</span>
        </figcaption>
      </figure>
    </section>
  );
};

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin, loading, error, announcement, stats }) => {
  const preview = usePreview();
  const { cover } = useSite();

  return (
    <div className="min-h-screen bg-black text-white overflow-x-clip">
      {announcement?.trim() && <p className="bg-white text-black text-center text-sm px-5 py-2.5">{announcement}</p>}

      <header className="px-5 sm:px-10 h-[72px] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Logo size={38} />
          <span className="text-2xl font-bold">zgen</span>
        </div>
        <div className="flex items-center gap-1">
        <ThemeButton />
        <button
          type="button"
          onClick={onLogin}
          disabled={loading}
          className="h-11 px-5 rounded-xl border border-white/25 hover:border-white text-[15px] font-medium cursor-pointer disabled:opacity-60"
        >
          เข้าสู่ระบบ
        </button>
        </div>
      </header>

      <main>
        <section className="px-5 sm:px-10 pt-8 sm:pt-10">
          <h1 className="font-bold text-[clamp(58px,10.4vw,168px)] leading-[1.42] sm:leading-[1.16] -mt-4 sm:mt-0 [text-wrap:balance]">
            {cover.headline}
          </h1>
          <div className="mt-5 sm:mt-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <p className="text-lg sm:text-xl text-zinc-300 leading-relaxed max-w-[44em] [text-wrap:balance]">
              {cover.sub.replace('{จำนวนเสียง}', String(ALL_VOICE_COUNT))}
            </p>
            <div className="shrink-0">
              <button
                type="button"
                onClick={onLogin}
                disabled={loading}
                className="w-full sm:w-auto h-16 px-8 rounded-2xl bg-white hover:bg-zinc-200 text-black text-lg font-semibold flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60 transition-colors"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <GoogleIcon />}
                {loading ? 'กำลังเข้าสู่ระบบ' : cover.cta}
              </button>
              {error && (
                <p role="alert" className="mt-3 max-w-sm text-[15px] text-red-300">
                  {error}
                </p>
              )}
            </div>
          </div>
        </section>

        {cover.showTimeline && (
          <section className="px-5 sm:px-10 pt-12 sm:pt-14" aria-label="ฟังตัวอย่างเสียง">
            <CoverTimeline />
          </section>
        )}

        {cover.showUsage && stats && stats.users > 0 && <Usage stats={stats} showChars={cover.showChars} />}

        {cover.showJobs && (
        <section className="pt-20 sm:pt-28">
          <h2 className="px-5 sm:px-10 text-xl sm:text-2xl text-zinc-300 pb-5">{cover.jobsTitle}</h2>
          <ul className="border-t border-white/15">
            {JOBS.map((j) => {
              const state = preview.stateOf(j.id);
              const on = state !== 'idle';
              return (
                <li key={j.id} className="border-b border-white/15">
                  <button
                    type="button"
                    onClick={() => preview.toggle(j.id, j.url)}
                    aria-label={`${on ? 'หยุด' : 'ฟัง'}เสียง ${j.voice} สำหรับ${j.job}`}
                    style={{ ['--c' as string]: voiceColor(j.id) }}
                    className={`w-full px-5 sm:px-10 py-4 sm:py-5 flex items-center justify-between gap-4 text-left cursor-pointer transition-colors duration-200 hover:bg-[var(--c)] hover:text-[#000] focus-visible:bg-[var(--c)] focus-visible:text-[#000] ${
                      on ? 'bg-[var(--c)] text-[#000]' : ''
                    }`}
                  >
                    <span className="text-[clamp(34px,5.6vw,76px)] font-bold leading-[1.3]">{j.job}</span>
                    <span className="flex items-center gap-3 sm:gap-4 text-base sm:text-xl font-medium whitespace-nowrap">
                      {preview.failedId === j.id ? 'ลองใหม่อีกครั้ง' : j.voice}
                      <span className="w-12 h-12 rounded-full bg-white text-black grid place-items-center">
                        {state === 'loading' ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : on ? (
                          <Pause className="w-5 h-5 fill-current" />
                        ) : (
                          <Play className="w-5 h-5 fill-current ml-0.5" />
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
        )}

        {cover.showClosing && (
        <section className="m-5 sm:m-10 mt-20 sm:mt-28 rounded-[28px] bg-white text-black px-6 sm:px-14 py-14 sm:py-20 flex flex-col lg:flex-row lg:items-end justify-between gap-10">
          <p className="text-[clamp(40px,6.4vw,96px)] font-bold leading-[1.2] [text-wrap:balance]">{cover.closing}</p>
          <button
            type="button"
            onClick={onLogin}
            disabled={loading}
            className="shrink-0 h-16 px-8 rounded-2xl bg-black hover:bg-zinc-800 text-white text-lg font-semibold flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60"
          >
            <GoogleIcon />
            {cover.cta}
          </button>
        </section>
        )}
      </main>

      <footer className="px-5 sm:px-10 pb-10 flex items-center gap-3 text-sm text-zinc-400">
        <Logo size={24} />
        zgen อ่านว่า ซีเจน
      </footer>
    </div>
  );
};
