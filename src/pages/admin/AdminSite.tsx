import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { BUILTIN_IDS, FREE_IDS } from '../../data/voices';
import { isPermissionError } from '../../services/voiceLibrary';
import { DEFAULT_SITE, type Plan, type Site } from '../../site/content';
import { saveSite, useSetSite, useSite } from '../../site/SiteContext';
import { RulesHelp } from './RulesHelp';

type PageId = 'cover' | 'studio' | 'plans' | 'history' | 'menu';
const PAGES: Array<[PageId, string]> = [
  ['cover', 'หน้าปก'],
  ['studio', 'สตูดิโอ'],
  ['plans', 'แพ็กเกจ'],
  ['history', 'ประวัติ'],
  ['menu', 'ทั้งเว็บ'],
];
const PREVIEW_URL: Record<PageId, string> = { cover: 'cover', studio: 'studio', plans: 'tokens', history: 'history', menu: 'studio' };

const field = 'w-full rounded-xl bg-black border border-white/15 px-4 py-3 text-base focus:border-white focus:outline-none';
const mini = 'w-10 h-10 shrink-0 grid place-items-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer disabled:opacity-30';

const Text: React.FC<{ label: string; value: string; onChange: (v: string) => void; rows?: number; hint?: string }> = ({ label, value, onChange, rows, hint }) => (
  <label className="block">
    <span className="block text-[15px] mb-1.5">{label}</span>
    {rows ? <textarea rows={rows} value={value} onChange={(e) => onChange(e.target.value)} className={field} /> : <input value={value} onChange={(e) => onChange(e.target.value)} className={field} />}
    {hint && <span className="block text-sm text-zinc-400 mt-1">{hint}</span>}
  </label>
);

const Toggle: React.FC<{ label: string; value: boolean; onChange: (v: boolean) => void }> = ({ label, value, onChange }) => (
  <label className="flex items-center justify-between gap-4 py-2 text-[15px] cursor-pointer">
    {label}
    <input type="checkbox" role="switch" checked={value} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
    <span className="w-12 h-7 rounded-full bg-zinc-700 peer-checked:bg-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-white relative transition-colors after:absolute after:top-1 after:left-1 after:w-5 after:h-5 after:rounded-full after:bg-black after:transition-transform peer-checked:after:translate-x-5" />
  </label>
);

const VoicePicker: React.FC<{ label: string; options: Array<{ id: string; name: string }>; value: string[]; onChange: (v: string[]) => void; max?: number }> = ({
  label,
  options,
  value,
  onChange,
  max = 8,
}) => {
  const swap = (i: number, j: number) => {
    const next = [...value];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div>
      <p className="text-[15px] mb-1.5">{label}</p>
      <ul className="space-y-1">
        {value.map((id, i) => (
          <li key={id} className="flex items-center gap-1 rounded-xl bg-white/[0.06] pl-4 pr-1 text-[15px]">
            <span className="flex-1 truncate">{options.find((o) => o.id === id)?.name || id}</span>
            <button type="button" className={mini} disabled={i === 0} aria-label="เลื่อนขึ้น" onClick={() => swap(i, i - 1)}><ArrowUp className="w-4 h-4" /></button>
            <button type="button" className={mini} disabled={i === value.length - 1} aria-label="เลื่อนลง" onClick={() => swap(i, i + 1)}><ArrowDown className="w-4 h-4" /></button>
            <button type="button" className={mini} aria-label="เอาออก" onClick={() => onChange(value.filter((x) => x !== id))}><Trash2 className="w-4 h-4" /></button>
          </li>
        ))}
      </ul>
      {value.length < max && (
        <select value="" aria-label={`เพิ่มเสียงใน${label}`} onChange={(e) => e.target.value && onChange([...value, e.target.value])} className={`${field} mt-2 cursor-pointer`}>
          <option value="">เพิ่มเสียง</option>
          {options.filter((o) => !value.includes(o.id)).map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      )}
    </div>
  );
};

/** แก้ทุกหน้าของเว็บ เห็นผลทันทีในตัวอย่างข้างๆ กดเผยแพร่แล้วผู้ใช้ถึงจะเห็น */
export const AdminSite: React.FC<{ onNotice: (m: string) => void; onError: (m: string) => void }> = ({ onNotice, onError }) => {
  const live = useSite();
  const setLive = useSetSite();
  const [draft, setDraft] = useState<Site>(live);
  const [page, setPage] = useState<PageId>('cover');
  const [phone, setPhone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [needRules, setNeedRules] = useState(false);
  const frame = useRef<HTMLIFrameElement | null>(null);
  const pane = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.5);

  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(live), [draft, live]);

  // ส่งร่างไปที่หน้าตัวอย่างทุกครั้งที่แก้
  useEffect(() => {
    const send = () => frame.current?.contentWindow?.postMessage({ type: 'zgen-site', site: draft }, window.location.origin);
    send();
    const onMessage = (e: MessageEvent) => {
      if (e.origin === window.location.origin && e.data?.type === 'zgen-preview-ready') send();
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [draft]);

  const width = phone ? 390 : 1280;
  useEffect(() => {
    const el = pane.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(Math.min(1, el.clientWidth / width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);

  // เตือนก่อนออกถ้ายังไม่เผยแพร่
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function set<K extends keyof Site>(key: K, patch: Partial<Site[K]>) {
    setDraft((d) => ({ ...d, [key]: { ...d[key], ...patch } }));
  }

  const publish = async () => {
    setSaving(true);
    try {
      await saveSite(draft);
      setLive(draft);
      onNotice('เผยแพร่แล้ว ผู้ใช้จะเห็นเมื่อเปิดหรือรีเฟรชเว็บ');
    } catch (err) {
      if (isPermissionError(err)) setNeedRules(true);
      else onError('เผยแพร่ไม่สำเร็จ ลองใหม่อีกครั้ง');
    } finally {
      setSaving(false);
    }
  };

  const { cover, studio, plans, history, menu, maintenance } = draft;
  const setPlan = (i: number, p: Partial<Plan>) => set('plans', { items: plans.items.map((x, j) => (j === i ? { ...x, ...p } : x)) });

  return (
    <div className="space-y-5">
      {needRules && <RulesHelp feature="การแก้หน้าเว็บ" />}

      <div className="flex flex-wrap items-center gap-2">
        {PAGES.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={page === id} onClick={() => setPage(id)} className={`h-11 px-5 rounded-xl text-[15px] cursor-pointer ${page === id ? 'bg-white text-black font-medium' : 'bg-white/[0.08] hover:bg-white/[0.15]'}`}>
            {label}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-2">
          {dirty && (
            <button type="button" onClick={() => setDraft(live)} className="h-11 px-4 rounded-xl text-[15px] text-zinc-300 hover:text-white cursor-pointer">
              ยกเลิกที่แก้
            </button>
          )}
          <button type="button" onClick={() => void publish()} disabled={!dirty || saving} className="h-11 px-6 rounded-xl bg-white text-black font-bold cursor-pointer disabled:bg-zinc-800 disabled:text-zinc-400 disabled:cursor-not-allowed">
            {saving ? 'กำลังเผยแพร่' : dirty ? 'เผยแพร่' : 'เผยแพร่แล้ว'}
          </button>
        </div>
      </div>

      <div className="grid xl:grid-cols-[400px_minmax(0,1fr)] gap-6 items-start">
        <div className="rounded-2xl bg-panel p-5 space-y-5">
          {page === 'cover' && (
            <>
              <Text label="หัวข้อใหญ่" value={cover.headline} onChange={(v) => set('cover', { headline: v })} />
              <Text label="ข้อความรอง" rows={3} value={cover.sub} onChange={(v) => set('cover', { sub: v })} hint="ใส่ {จำนวนเสียง} ตรงไหน จะกลายเป็นจำนวนเสียงจริง" />
              <Text label="ปุ่มเข้าใช้" value={cover.cta} onChange={(v) => set('cover', { cta: v })} />
              <div className="divide-y divide-white/10">
                <Toggle label="ไทม์ไลน์เสียง" value={cover.showTimeline} onChange={(v) => set('cover', { showTimeline: v })} />
                <Toggle label="จำนวนผู้ใช้จริง" value={cover.showUsage} onChange={(v) => set('cover', { showUsage: v })} />
                {cover.showUsage && <Toggle label="ตัวอักษรที่สร้างทั้งหมด" value={cover.showChars} onChange={(v) => set('cover', { showChars: v })} />}
                <Toggle label="เสียงแยกตามงาน" value={cover.showJobs} onChange={(v) => set('cover', { showJobs: v })} />
                <Toggle label="แผ่นขาวท้ายหน้า" value={cover.showClosing} onChange={(v) => set('cover', { showClosing: v })} />
              </div>
              {cover.showJobs && <Text label="หัวข้อเสียงแยกตามงาน" value={cover.jobsTitle} onChange={(v) => set('cover', { jobsTitle: v })} />}
              {cover.showClosing && <Text label="ข้อความท้ายหน้า" value={cover.closing} onChange={(v) => set('cover', { closing: v })} />}
            </>
          )}

          {page === 'studio' && (
            <>
              <Text label="ข้อความในช่องพิมพ์" value={studio.placeholder} onChange={(v) => set('studio', { placeholder: v })} hint="{เสียง} จะกลายเป็นชื่อเสียงที่เลือก" />
              <label className="block">
                <span className="block text-[15px] mb-1.5">รุ่นที่เปิดมาเจอก่อน</span>
                <select value={studio.defaultVersion} onChange={(e) => set('studio', { defaultVersion: e.target.value })} className={`${field} cursor-pointer`}>
                  <option value="zgen-v1">zgen v1</option>
                  <option value="zgen-free">zgen free</option>
                </select>
              </label>
              <VoicePicker label="แถวเสียงเด่น zgen v1 (เสียงแรกคือเสียงเริ่มต้น)" options={BUILTIN_IDS} value={studio.shelfV1} onChange={(v) => set('studio', { shelfV1: v })} />
              <VoicePicker label="แถวเสียงเด่น zgen free (เสียงแรกคือเสียงเริ่มต้น)" options={FREE_IDS} value={studio.shelfFree} onChange={(v) => set('studio', { shelfFree: v })} />
              <VoicePicker label="เสียงที่ซ่อนจากผู้ใช้" options={[...BUILTIN_IDS, ...FREE_IDS]} value={studio.hiddenVoices} onChange={(v) => set('studio', { hiddenVoices: v })} max={100} />
              <div>
                <p className="text-[15px] mb-1.5">ประโยคตัวอย่าง</p>
                <ul className="space-y-3">
                  {studio.examples.map((ex, i) => {
                    const edit = (p: Partial<typeof ex>) => set('studio', { examples: studio.examples.map((x, j) => (j === i ? { ...x, ...p } : x)) });
                    return (
                      <li key={i} className="rounded-xl bg-white/[0.06] p-3 space-y-2">
                        <div className="flex gap-1">
                          <input aria-label="ชื่อปุ่ม" value={ex.label} onChange={(e) => edit({ label: e.target.value })} className={field} />
                          <button type="button" className={mini} aria-label="ลบตัวอย่าง" onClick={() => set('studio', { examples: studio.examples.filter((_, j) => j !== i) })}><Trash2 className="w-4 h-4" /></button>
                        </div>
                        <textarea aria-label="ประโยค" rows={3} value={ex.text} onChange={(e) => edit({ text: e.target.value })} className={field} />
                      </li>
                    );
                  })}
                </ul>
                {studio.examples.length < 6 && (
                  <button type="button" onClick={() => set('studio', { examples: [...studio.examples, { label: 'ตัวอย่างใหม่', text: '' }] })} className="mt-2 h-11 px-4 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] text-[15px] flex items-center gap-2 cursor-pointer">
                    <Plus className="w-4 h-4" /> เพิ่มตัวอย่าง
                  </button>
                )}
              </div>
              <Toggle label="ไทม์ไลน์เสียงที่สร้าง" value={studio.showClips} onChange={(v) => set('studio', { showClips: v })} />
              {studio.showClips && <Text label="หัวข้อไทม์ไลน์" value={studio.clipsTitle} onChange={(v) => set('studio', { clipsTitle: v })} />}
            </>
          )}

          {page === 'plans' && (
            <>
              <Toggle label="แสดงแพ็กเกจให้ผู้ใช้เห็น" value={plans.show} onChange={(v) => set('plans', { show: v })} />
              <Text label="หัวข้อ" value={plans.title} onChange={(v) => set('plans', { title: v })} />
              <Text label="ข้อความรอง" value={plans.sub} onChange={(v) => set('plans', { sub: v })} />
              <Text label="ข้อความบนปุ่ม" value={plans.button} onChange={(v) => set('plans', { button: v })} />
              <Text label="หมายเหตุ" rows={2} value={plans.note} onChange={(v) => set('plans', { note: v })} />
              {plans.items.map((p, i) => (
                <div key={i} className="rounded-xl bg-white/[0.06] p-4 space-y-3">
                  <div className="grid grid-cols-[1fr_110px_auto] gap-2 items-end">
                    <Text label="ชื่อ" value={p.name} onChange={(v) => setPlan(i, { name: v })} />
                    <Text label="บาท" value={String(p.price)} onChange={(v) => setPlan(i, { price: Number(v.replace(/\D/g, '')) || 0 })} />
                    <button type="button" className={`${mini} mb-1`} aria-label={`ลบแพ็กเกจ ${p.name}`} onClick={() => set('plans', { items: plans.items.filter((_, j) => j !== i) })}><Trash2 className="w-4 h-4" /></button>
                  </div>
                  <Text label="สิทธิพิเศษ (บรรทัดละข้อ)" rows={4} value={p.perks.join('\n')} onChange={(v) => setPlan(i, { perks: v.split('\n') })} />
                  <Toggle label="แพ็กเกจแนะนำ" value={p.highlight} onChange={(v) => set('plans', { items: plans.items.map((x, j) => ({ ...x, highlight: j === i ? v : v ? false : x.highlight })) })} />
                </div>
              ))}
              {plans.items.length < 4 && (
                <button type="button" onClick={() => set('plans', { items: [...plans.items, { name: 'แพ็กเกจใหม่', price: 0, perks: [], highlight: false }] })} className="h-11 px-4 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] text-[15px] flex items-center gap-2 cursor-pointer">
                  <Plus className="w-4 h-4" /> เพิ่มแพ็กเกจ
                </button>
              )}
            </>
          )}

          {page === 'history' && (
            <>
              <Text label="หัวข้อ" value={history.title} onChange={(v) => set('history', { title: v })} />
              <label className="block">
                <span className="block text-[15px] mb-1.5">เก็บเสียงไว้กี่นาที</span>
                <input type="number" min={5} max={1440} value={history.keepMinutes} onChange={(e) => set('history', { keepMinutes: Number(e.target.value) })} className={field} />
                <span className="block text-sm text-zinc-400 mt-1">ตั้งได้ 5 ถึง 1,440 นาที (1 วัน) ครบแล้วเสียงหายเอง ข้อความยังอยู่</span>
              </label>
            </>
          )}

          {page === 'menu' && (
            <>
              <div className="divide-y divide-white/10">
                <Toggle label="เมนูประวัติ" value={menu.history} onChange={(v) => set('menu', { history: v })} />
                <Toggle label="เมนูแพ็กเกจ" value={menu.plans} onChange={(v) => set('menu', { plans: v })} />
                <Toggle label="เมนู API" value={menu.api} onChange={(v) => set('menu', { api: v })} />
                <Toggle label="ปิดปรับปรุงเว็บ (แอดมินยังเข้าได้)" value={maintenance.on} onChange={(v) => set('maintenance', { on: v })} />
              </div>
              {maintenance.on && <Text label="ข้อความตอนปิดปรับปรุง" value={maintenance.message} onChange={(v) => set('maintenance', { message: v })} />}
            </>
          )}

          <button type="button" onClick={() => setDraft((d) => (page === 'menu' ? { ...d, menu: DEFAULT_SITE.menu, maintenance: DEFAULT_SITE.maintenance } : { ...d, [page]: DEFAULT_SITE[page] }))} className="text-[15px] text-zinc-400 hover:text-white underline underline-offset-4 cursor-pointer">
            คืนค่าเริ่มต้นของหน้านี้
          </button>
        </div>

        <div className="xl:sticky xl:top-6">
          <div className="flex items-center justify-between mb-2 text-[15px]">
            <span className="text-zinc-400">ตัวอย่าง</span>
            <div className="flex gap-1">
              {[
                [false, 'คอม'],
                [true, 'มือถือ'],
              ].map(([v, label]) => (
                <button key={String(v)} type="button" aria-pressed={phone === v} onClick={() => setPhone(v as boolean)} className={`h-9 px-3 rounded-lg cursor-pointer ${phone === v ? 'bg-white text-black' : 'text-zinc-300 hover:text-white'}`}>
                  {label as string}
                </button>
              ))}
            </div>
          </div>
          <div ref={pane} className="rounded-2xl border border-white/15 overflow-hidden bg-black h-[70vh] flex justify-center">
            <iframe
              ref={frame}
              key={PREVIEW_URL[page]}
              title="ตัวอย่างหน้าเว็บ"
              src={`/?preview=${PREVIEW_URL[page]}`}
              style={{ width, height: `${70 / scale}vh`, transform: `scale(${scale})`, transformOrigin: 'top center' }}
              className="shrink-0 border-0"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
