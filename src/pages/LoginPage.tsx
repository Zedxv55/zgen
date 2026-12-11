import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Pause, Play } from 'lucide-react';
import { CoverTimeline } from '../components/CoverTimeline';
import { ThemeButton } from '../components/ThemeButton';
import { Logo } from '../components/Logo';
import { RichText, SiteFooter } from './InfoPage';
import { safeUrl } from '../site/content';
import { ALL_VOICE_COUNT, ALL_VOICES } from '../data/voices';
import { lastDays, useLive, type Live } from '../services/live';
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

const GoogleIcon = () => (
  <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
    <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
  </svg>
);

/** ตัวเลขที่วิ่งขึ้นเมื่อมีค่าใหม่ */
const CountUp: React.FC<{ n: number }> = ({ n }) => {
  const [shown, setShown] = useState(n);
  const from = useRef(n);
  useEffect(() => {
    const start = from.current;
    from.current = n;
    if (start === n || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setShown(n);
    const t0 = performance.now();
    let frame = requestAnimationFrame(function step(t) {
      const k = Math.min(1, (t - t0) / 900);
      setShown(Math.round(start + (n - start) * (1 - (1 - k) ** 3)));
      if (k < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [n]);
  return <>{shown.toLocaleString()}</>;
};

/** ตัวเลขผู้ใช้จริงกับไทม์ไลน์การใช้งาน 14 วัน (นับจากฐานข้อมูล ดู services/siteStats.ts) */
const Usage: React.FC<{ stats: SiteStats; live: Live | null }> = ({ stats, live }) => {
  const { cover } = useSite();
  const floor = cover.exactUsers ? 0 : moreThan(stats.users);
  const top = Math.max(...stats.days, 1);
  const dayOf = (i: number) => {
    const d = new Date(stats.at * 1000);
    d.setDate(d.getDate() - (stats.days.length - 1 - i));
    return d;
  };
  return (
    <section className="px-5 sm:px-10 py-20 sm:py-28 grid lg:grid-cols-[auto_1fr] gap-x-20 gap-y-12 items-end">
      <div>
        <p className="text-xl sm:text-2xl text-zinc-300">{floor ? cover.usageTitle : cover.usageTitle.replace(/มากกว่า$/, '')}</p>
        <p className="font-bold leading-[1.15] tabular-nums whitespace-nowrap">
          <span className="text-[clamp(96px,15vw,220px)]"><CountUp n={floor || stats.users} /></span>
          <span className="text-4xl sm:text-5xl ml-4">{cover.usageUnit}</span>
        </p>
        {cover.showChars && stats.chars > 0 && (
          <p className="mt-2 text-xl sm:text-2xl text-zinc-300">
            <span className="block font-bold text-white text-[clamp(44px,6vw,84px)] leading-[1.25] tabular-nums"><CountUp n={stats.chars} /></span>
            {cover.charsLabel}
          </p>
        )}
        {cover.showViews && live && live.views > 0 && (
          <p className="mt-2 text-xl sm:text-2xl text-zinc-300">
            <span className="block font-bold text-white text-[clamp(44px,6vw,84px)] leading-[1.25] tabular-nums"><CountUp n={live.views} /></span>
            {cover.viewsLabel}
          </p>
        )}
        {cover.clipsLabel && <p className="mt-2 text-lg text-zinc-400">{cover.clipsLabel.replace('{จำนวน}', stats.clips.toLocaleString())}</p>}
      </div>
      {cover.showGraph && <figure className="min-w-0">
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
      </figure>}
    </section>
  );
};

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin, loading, error, announcement, stats }) => {
  const preview = usePreview();
  const { cover, brand } = useSite();
  const live = useLive();
  // ตัวเลขสดก่อน ถ้ายังไม่มีใช้ตัวเลขที่แอดมินนับไว้
  const shown: SiteStats | null = live ? { users: live.users || stats?.users || 0, clips: live.clips, chars: live.chars, days: lastDays(live.days), at: Date.now() / 1000 } : stats;

  const jobs = cover.jobs.flatMap((j) => {
    const v = ALL_VOICES.find((x) => x.id === j.voice);
    return v && j.job ? [{ job: j.job, id: v.id, voice: v.name, url: v.previewUrl }] : [];
  });

  const sections: Record<string, React.ReactNode> = {
    timeline: cover.showTimeline && (
          <section className="px-5 sm:px-10 pt-12 sm:pt-14" aria-label="ฟังตัวอย่างเสียง">
            <CoverTimeline />
          </section>
        ),
    usage: cover.showUsage && shown && shown.users > 0 && <Usage stats={shown} live={live} />,
    jobs: cover.showJobs && jobs.length > 0 && (
        <section className="pt-20 sm:pt-28">
          <h2 className="px-5 sm:px-10 text-xl sm:text-2xl text-zinc-300 pb-5">{cover.jobsTitle}</h2>
          <ul className="border-t border-white/15">
            {jobs.map((j) => {
              const state = preview.stateOf(j.id);
              const on = state !== 'idle';
              return (
                <li key={j.id + j.job} className="border-b border-white/15">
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
        ),
    closing: cover.showClosing && (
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
        ),
    blocks: cover.blocks.length > 0 && (
      <section className="px-5 sm:px-10 pt-20 sm:pt-28 space-y-16">
        {cover.blocks.map((b, i) => (
          <div key={i} className="grid lg:grid-cols-2 gap-x-16 gap-y-5">
            <h2 className="text-4xl sm:text-6xl font-bold leading-[1.25] [text-wrap:balance]">{b.title}</h2>
            <div className="space-y-6">
              <RichText text={b.text} />
              {b.button && safeUrl(b.url) && (
                <a href={safeUrl(b.url)} className="inline-grid place-items-center h-14 px-7 rounded-2xl bg-white text-black text-lg font-bold">
                  {b.button}
                </a>
              )}
            </div>
          </div>
        ))}
      </section>
    ),
    faq: cover.faq.length > 0 && (
      <section className="px-5 sm:px-10 pt-20 sm:pt-28">
        <h2 className="text-4xl sm:text-6xl font-bold leading-[1.25] mb-6">{cover.faqTitle}</h2>
        <div className="border-t border-white/15">
          {cover.faq.map((f, i) => (
            <details key={i} className="border-b border-white/15 py-5">
              <summary className="cursor-pointer text-xl sm:text-2xl font-semibold">{f.q}</summary>
              <div className="pt-4 max-w-3xl">
                <RichText text={f.a} />
              </div>
            </details>
          ))}
        </div>
      </section>
    ),
  };

  return (
    <div className="min-h-screen bg-black text-white overflow-x-clip">
      {announcement?.trim() && <p className="bg-white text-black text-center text-sm px-5 py-2.5">{announcement}</p>}

      <header className="px-5 sm:px-10 h-[72px] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Logo size={38} />
          <span className="text-2xl font-bold">{brand.name}</span>
        </div>
        <div className="flex items-center gap-1">
        <ThemeButton />
        <button
          type="button"
          onClick={onLogin}
          disabled={loading}
          className="h-11 px-5 rounded-xl border border-white/25 hover:border-white text-[15px] font-medium cursor-pointer disabled:opacity-60"
        >
          {cover.login}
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
              {cover.consent && <p className="mt-3 text-sm text-zinc-400 max-w-xs">{cover.consent}</p>}
              {error && (
                <p role="alert" className="mt-3 max-w-sm text-[15px] text-red-300">
                  {error}
                </p>
              )}
            </div>
          </div>
        </section>

        {cover.order.map((id) => (
          <React.Fragment key={id}>{sections[id]}</React.Fragment>
        ))}
      </main>

      <SiteFooter className="px-5 sm:px-10 pt-10 pb-10" />
    </div>
  );
};
