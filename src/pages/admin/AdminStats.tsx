import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crown, ImageDown, RefreshCw } from 'lucide-react';
import { fetchLive, liveDay, useLive } from '../../services/live';
import { refreshSiteStats, type SiteStats } from '../../services/siteStats';
import { dayKey, loadUsage, maskEmail, rankPeople, type Usage } from '../../services/usage';
import { useSite } from '../../site/SiteContext';
import { RulesHelp } from './RulesHelp';
import { drawPoster } from './poster';

const PERIODS: Array<[number, string]> = [
  [0, 'ตั้งแต่เปิดเว็บ'],
  [30, '30 วัน'],
  [7, '7 วัน'],
  [1, 'วันนี้'],
];
const CHART_DAYS = 30;

const chip = (on: boolean) =>
  `h-11 px-4 rounded-xl text-[15px] whitespace-nowrap cursor-pointer transition-colors ${on ? 'bg-white text-black font-medium' : 'bg-white/[0.08] text-zinc-200 hover:bg-white/[0.15]'}`;

/** สรุปการใช้งาน กับอันดับคนใช้เยอะ มีมุมมองสำหรับแคปไปโพสต์ที่ปิดอีเมลให้ */
export const AdminStats: React.FC<{ onError: (m: string) => void }> = ({ onError }) => {
  const { studio } = useSite();
  const [usage, setUsage] = useState<Usage | null>(null);
  const [site, setSite] = useState<SiteStats | null>(null);
  const [reading, setReading] = useState(0);
  const [busy, setBusy] = useState(false);
  const [period, setPeriod] = useState(0);
  const [publicView, setPublicView] = useState(false);
  const [withAdmins, setWithAdmins] = useState(false);
  const [title, setTitle] = useState('คนใช้ zgen เยอะที่สุด');
  const [shown, setShown] = useState(20);

  const load = async (fresh = false) => {
    setBusy(true);
    try {
      // ยังไม่มีตัวเลขสด: อ่านของจริงแล้วสร้างให้
      const has = await fetchLive().catch(() => null);
      const u = await loadUsage(setReading, fresh || !has || Boolean(localStorage.getItem('zgen:liveBlocked')));
      setUsage(u);
      const st = await refreshSiteStats(u, false, studio.voiceEdits);
      setSite(st);
      // เพิ่งวางกฎใหม่: รอบหน้าอ่านสดทันที ไม่รอ 10 นาที
      if (st?.liveBlocked) localStorage.setItem('zgen:liveBlocked', '1');
      else localStorage.removeItem('zgen:liveBlocked');
    } catch {
      onError('อ่านสถิติไม่สำเร็จ ลองใหม่อีกครั้ง');
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    void load();
  }, []);

  // มีคนสร้างเสียงเพิ่ม ก็อ่านรายการใหม่เอง (อย่างมากนาทีละครั้ง)
  const live = useLive();
  const liveClips = live?.clips ?? -1;
  const lastLoad = useRef(Date.now());
  const seenClips = useRef(-1);
  useEffect(() => {
    if (liveClips < 0 || busy) return;
    if (seenClips.current >= 0 && liveClips > seenClips.current && Date.now() - lastLoad.current > 120_000) {
      lastLoad.current = Date.now();
      seenClips.current = liveClips;
      void load(true);
    } else if (seenClips.current < 0) seenClips.current = liveClips;
  }, [liveClips, busy]);

  const ranks = useMemo(() => (usage ? rankPeople(usage, period, withAdmins) : []), [usage, period, withAdmins]);

  const sums = useMemo(() => {
    const perDay = new Map<string, [number, number]>();
    let clips = 0;
    let chars = 0;
    Object.values(usage?.people || {}).forEach((p) =>
      Object.entries(p.days).forEach(([d, [c, w]]) => {
        const v = perDay.get(d) || [0, 0];
        perDay.set(d, [v[0] + c, v[1] + w]);
        clips += c;
        chars += w;
      })
    );
    const chart = Array.from({ length: CHART_DAYS }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (CHART_DAYS - 1 - i));
      return { d, chars: perDay.get(dayKey(d))?.[1] || 0 };
    });
    const today = dayKey(new Date());
    const activeToday = Object.values(usage?.people || {}).filter((p) => p.days[today]).length;
    return { clips, chars, chart, today: perDay.get(today) || [0, 0], activeToday };
  }, [usage]);

  if (!usage) {
    return <p className="py-16 text-center text-zinc-400">{reading ? `อ่านแล้ว ${reading.toLocaleString()} รายการ` : 'กำลังอ่านสถิติ'}</p>;
  }

  const top = Math.max(...sums.chart.map((c) => c.chars), 1);
  const maxChars = ranks[0]?.chars || 1;
  const periodName = PERIODS.find(([d]) => d === period)?.[1] || '';

  const download = async () => {
    try {
      const url = URL.createObjectURL(await drawPoster(ranks, title, periodName));
      const a = document.createElement('a');
      a.href = url;
      a.download = `zgen-rank-${dayKey(new Date())}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch {
      onError('สร้างรูปไม่สำเร็จ');
    }
  };

  return (
    <div className="space-y-12">
      {(usage.apiBlocked || site?.liveBlocked) && <RulesHelp feature="ตัวเลขสด" />}
      <section>
        <div className="flex flex-wrap gap-x-14 gap-y-6">
          {[
            [(site?.users ?? Object.keys(usage.people).length).toLocaleString(), 'คนสมัครทั้งหมด'],
            [sums.chars.toLocaleString(), 'ตัวอักษรที่สร้างทั้งหมด'],
            [sums.clips.toLocaleString(), 'เสียงที่สร้างทั้งหมด'],
            [sums.activeToday.toLocaleString(), 'คนที่ใช้วันนี้'],
            [sums.today[1].toLocaleString(), 'ตัวอักษรที่สร้างวันนี้'],
            ...(live
              ? [
                  [live.views.toLocaleString(), 'คนเข้าชมเว็บทั้งหมด'],
                  [(live.viewDays[liveDay()] || 0).toLocaleString(), 'คนเข้าชมวันนี้'],
                ]
              : []),
          ].map(([n, label]) => (
            <div key={label}>
              <p className="text-4xl sm:text-5xl font-bold tabular-nums leading-tight">{n}</p>
              <p className="text-[15px] text-zinc-400">{label}</p>
            </div>
          ))}
        </div>
        <figure className="mt-8">
          <div className="flex items-end gap-[3px] sm:gap-1.5 h-36">
            {sums.chart.map((c, i) => (
              <span
                key={i}
                title={`${c.d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}: ${c.chars.toLocaleString()} ตัวอักษร`}
                className={`flex-1 rounded-t ${i === CHART_DAYS - 1 ? 'bg-white' : 'bg-zinc-600 hover:bg-zinc-400'}`}
                style={{ height: `${Math.max(1.5, (c.chars / top) * 100)}%` }}
              />
            ))}
          </div>
          <figcaption className="flex justify-between border-t border-zinc-700 pt-2 text-sm text-zinc-400">
            <span>{CHART_DAYS} วันก่อน</span>
            <span>ตัวอักษรต่อวัน สูงสุด {top.toLocaleString()}</span>
            <span>วันนี้</span>
          </figcaption>
        </figure>
      </section>

      <section aria-label="อันดับคนใช้เยอะ">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-4">
          <h2 className="text-2xl sm:text-3xl font-bold">{title}</h2>
          <div className="flex gap-1 p-1 rounded-xl bg-panel" role="radiogroup" aria-label="มุมมอง">
            {[
              [false, 'แอดมินดู'],
              [true, 'โพสต์ให้คนดู'],
            ].map(([v, label]) => (
              <button
                key={String(v)}
                type="button"
                role="radio"
                aria-checked={publicView === v}
                onClick={() => setPublicView(v as boolean)}
                className={`h-10 px-4 rounded-lg text-[15px] cursor-pointer ${publicView === v ? 'bg-white text-black font-medium' : 'text-zinc-300 hover:text-white'}`}
              >
                {label as string}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 mb-4">
          {PERIODS.map(([d, label]) => (
            <button key={d} type="button" aria-pressed={period === d} onClick={() => setPeriod(d)} className={chip(period === d)}>
              {label}
            </button>
          ))}
          {publicView ? (
            <>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={60}
                aria-label="หัวข้อบนรูป"
                className="flex-1 min-w-[200px] h-11 rounded-xl bg-panel px-4 text-[15px]"
              />
              <button type="button" onClick={() => void download()} disabled={!ranks.length} className={`${chip(true)} flex items-center gap-2 disabled:opacity-40`}>
                <ImageDown className="w-5 h-5" /> โหลดรูปไปโพสต์
              </button>
            </>
          ) : (
            <label className="flex items-center gap-2 px-2 text-[15px] text-zinc-300 cursor-pointer">
              <input type="checkbox" checked={withAdmins} onChange={(e) => setWithAdmins(e.target.checked)} className="w-4 h-4 accent-white" />
              นับแอดมินด้วย
            </label>
          )}
        </div>

        {ranks.length === 0 ? (
          <p className="rounded-2xl bg-panel p-10 text-center text-zinc-400">ยังไม่มีใครสร้างเสียงในช่วงนี้</p>
        ) : (
          <ol className="space-y-1.5">
            {ranks.slice(0, publicView ? 10 : shown).map((r, i) => (
              <li key={r.uid} className="relative rounded-xl bg-panel overflow-hidden">
                <span aria-hidden="true" className={`absolute inset-y-0 left-0 ${i === 0 ? 'bg-white/25' : 'bg-white/[0.09]'}`} style={{ width: `${(r.chars / maxChars) * 100}%` }} />
                <div className="relative flex items-center gap-4 px-4 sm:px-5 py-3">
                  <span className="w-9 shrink-0 text-xl font-bold tabular-nums flex items-center justify-center">
                    {i === 0 ? <Crown className="w-6 h-6 fill-current text-gold" aria-label="อันดับ 1" /> : i + 1}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block truncate text-[17px] font-medium">{publicView ? maskEmail(r.email) : r.email || 'ไม่ทราบอีเมล'}</span>
                    {!publicView && (
                      <span className="block text-sm text-zinc-400">
                        สร้าง {r.clips.toLocaleString()} ครั้ง · เข้ามาใช้ {r.activeDays} วัน · เริ่มใช้เมื่อ {r.sinceDays} วันก่อน
                      </span>
                    )}
                  </span>
                  <span className="text-xl font-bold tabular-nums whitespace-nowrap">
                    {r.chars.toLocaleString()} <span className="text-[15px] font-normal text-zinc-300">ตัวอักษร</span>
                  </span>
                </div>
              </li>
            ))}
          </ol>
        )}
        {!publicView && ranks.length > shown && (
          <button type="button" onClick={() => setShown((n) => n + 50)} className={`${chip(false)} mt-4`}>
            ดูเพิ่ม (ทั้งหมด {ranks.length.toLocaleString()} คน)
          </button>
        )}
      </section>

      {!publicView && (
        <section className="flex flex-wrap items-start justify-between gap-4 border-t border-white/10 pt-6">
          <details className="flex-1 min-w-[260px]">
            <summary className="cursor-pointer text-[15px] text-zinc-300">สร้างเสียงไม่สำเร็จ {Object.values(usage.errors).reduce((a, b) => a + b, 0).toLocaleString()} ครั้ง</summary>
            <ul className="mt-3 space-y-2 text-sm">
              {usage.recentErrors.map((e, i) => (
                <li key={i} className="text-zinc-400">
                  <span className="text-zinc-200">{e.email}</span> {new Date(e.at).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  <span className="block">{e.message}</span>
                </li>
              ))}
            </ul>
          </details>
          <button type="button" onClick={() => void load(true)} disabled={busy} className={`${chip(false)} flex items-center gap-2 disabled:opacity-50`}>
            <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} /> อัปเดต
          </button>
        </section>
      )}
    </div>
  );
};
