import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { BUILTIN_IDS, FREE_IDS } from '../../data/voices';
import { listVoices } from '../../services/voiceLibrary';
import { type CoverTrack, NEW_ITEM, slugify } from '../../site/content';
import { TrackField } from './TrackField';
import { LABELS, LONG, SECTION_NAMES } from './siteLabels';

export const field = 'w-full rounded-xl bg-black border border-white/15 px-4 py-3 text-base focus:border-white focus:outline-none';
export const mini = 'w-10 h-10 shrink-0 grid place-items-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer disabled:opacity-30';
const addBtn = 'mt-2 h-11 px-4 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] text-[15px] flex items-center gap-2 cursor-pointer';

type Opt = Array<{ id: string; name: string }>;
const ALL_VOICES: Opt = [...BUILTIN_IDS, ...FREE_IDS];
/** ช่องที่ต้องเลือกจากรายการ */
const SELECT: Record<string, Opt> = {
  'brand.theme': [
    { id: 'dark', name: 'มืด' },
    { id: 'light', name: 'สว่าง' },
  ],
  'studio.defaultVersion': [
    { id: 'zgen-v1', name: 'zgen v1' },
    { id: 'zgen-free', name: 'zgen free' },
  ],
  'cover.jobs.voice': ALL_VOICES,
  'nav.page': [
    { id: 'studio', name: 'สตูดิโอ' },
    { id: 'history', name: 'ประวัติ' },
    { id: 'tokens', name: 'แพ็กเกจ' },
    { id: 'api', name: 'API' },
    { id: 'link', name: 'ลิงก์อื่น' },
  ],
};
const PICK: Record<string, Opt> = { 'studio.shelfV1': BUILTIN_IDS, 'studio.shelfFree': FREE_IDS };
const MAX_ITEMS: Record<string, number> = { 'studio.shelfV1': 8, 'studio.shelfFree': 8, nav: 7, 'plans.items': 4 };

const nameOf = (path: string) => {
  const l = LABELS[path];
  return Array.isArray(l) ? l : [l || path, ''];
};

const Head: React.FC<{ path: string }> = ({ path }) => {
  const [label, hint] = nameOf(path);
  return (
    <span className="block mb-1.5">
      <span className="block text-[15px]">{label}</span>
      {hint && <span className="block text-sm text-zinc-400">{hint}</span>}
    </span>
  );
};

export const Toggle: React.FC<{ label: string; value: boolean; onChange: (v: boolean) => void }> = ({ label, value, onChange }) => (
  <label className="flex items-center justify-between gap-4 py-1.5 text-[15px] cursor-pointer">
    {label}
    <input type="checkbox" role="switch" checked={value} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
    <span className="shrink-0 w-12 h-7 rounded-full bg-zinc-700 peer-checked:bg-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-white relative transition-colors after:absolute after:top-1 after:left-1 after:w-5 after:h-5 after:rounded-full after:bg-black after:transition-transform peer-checked:after:translate-x-5" />
  </label>
);

const NumberField: React.FC<{ value: number; onChange: (n: number) => void }> = ({ value, onChange }) => {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      type="number"
      inputMode="numeric"
      value={draft ?? value}
      onChange={(e) => {
        setDraft(e.target.value);
        if (e.target.value !== '' && Number.isFinite(Number(e.target.value))) onChange(Number(e.target.value));
      }}
      onBlur={() => setDraft(null)}
      className={field}
    />
  );
};

/** ย่อรูปในเครื่องก่อน เพราะโลโก้เก็บรวมกับเนื้อหาเว็บ */
async function shrinkLogo(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  for (const size of [256, 192, 128, 96]) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const k = Math.min(size / img.width, size / img.height);
    c.getContext('2d')?.drawImage(img, (size - img.width * k) / 2, (size - img.height * k) / 2, img.width * k, img.height * k);
    const url = c.toDataURL('image/webp', 0.9);
    if (url.length < 40_000) return url;
  }
  throw new Error('รูปใหญ่เกินไป');
}

const LogoField: React.FC<{ value: string; onChange: (v: string) => void }> = ({ value, onChange }) => {
  const [error, setError] = useState('');
  return (
    <div>
      <Head path="brand.logo" />
      <div className="flex items-center gap-3">
        {value && <img src={value} alt="โลโก้ปัจจุบัน" className="w-14 h-14 rounded-lg object-contain bg-white/10" />}
        <label className="h-11 px-4 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] text-[15px] grid place-items-center cursor-pointer has-[:focus-visible]:outline-2">
          เลือกรูป
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) shrinkLogo(f).then((v) => (setError(''), onChange(v))).catch(() => setError('ใช้รูปนี้ไม่ได้ ลองไฟล์ PNG หรือ JPG'));
            }}
          />
        </label>
        {value && (
          <button type="button" onClick={() => onChange('')} className="text-[15px] text-zinc-400 hover:text-white cursor-pointer">
            กลับไปใช้ตัว Z
          </button>
        )}
      </div>
      {error && <p role="alert" className="text-red-300 text-sm mt-2">{error}</p>}
    </div>
  );
};

interface FieldProps {
  path: string;
  value: unknown;
  onChange: (v: unknown) => void;
}

/** ช่องกรอกที่สร้างเองตามชนิดข้อมูล: ข้อความ ตัวเลข สวิตช์ รายการ (เพิ่ม ลบ เลื่อน) */
export const SiteField: React.FC<FieldProps> = ({ path, value, onChange }) => {
  if (path === 'brand.logo') return <LogoField value={value as string} onChange={onChange} />;
  if (path === 'cover.tracks') return <TrackField value={value as CoverTrack[]} onChange={onChange} />;
  if (Array.isArray(value)) return <ListField path={path} value={value} onChange={onChange} />;
  if (value && typeof value === 'object') {
    return (
      <div className="space-y-3">
        {Object.entries(value).map(([k, v]) => (
          <SiteField key={k} path={`${path}.${k}`} value={v} onChange={(n) => onChange({ ...value, [k]: n })} />
        ))}
      </div>
    );
  }
  if (typeof value === 'boolean') return <Toggle label={nameOf(path)[0]} value={value} onChange={onChange} />;
  const opts = SELECT[path];
  return (
    <label className="block">
      <Head path={path} />
      {typeof value === 'number' ? (
        <NumberField value={value} onChange={onChange} />
      ) : opts ? (
        <select value={String(value)} onChange={(e) => onChange(e.target.value)} className={`${field} cursor-pointer`}>
          {opts.map((o) => (
            <option key={o.id} value={o.id}>{o.name}</option>
          ))}
        </select>
      ) : LONG.has(path) ? (
        <textarea rows={path === 'pages.body' ? 14 : 3} value={String(value)} onChange={(e) => onChange(e.target.value)} className={field} />
      ) : (
        <input value={String(value)} onChange={(e) => onChange(path === 'pages.slug' ? e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') : e.target.value)} onBlur={() => path === 'pages.slug' && onChange(slugify(String(value)) || 'page')} className={field} />
      )}
    </label>
  );
};

const ListField: React.FC<{ path: string; value: unknown[]; onChange: (v: unknown[]) => void }> = ({ path, value, onChange }) => {
  const [shared, setShared] = useState<Opt>([]);
  useEffect(() => {
    if (path === 'studio.shelfV1') listVoices().then((v) => setShared(v.map(({ id, name }) => ({ id, name })))).catch(() => {});
  }, [path]);
  const pick = PICK[path] && [...shared, ...PICK[path]];
  const fixed = path === 'cover.order';
  const swap = (i: number, j: number) => {
    const next = [...value];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const tools = (i: number, name: string) => (
    <span className="flex shrink-0">
      <button type="button" className={mini} disabled={i === 0} aria-label={`เลื่อน ${name} ขึ้น`} onClick={() => swap(i, i - 1)}><ArrowUp className="w-4 h-4" /></button>
      <button type="button" className={mini} disabled={i === value.length - 1} aria-label={`เลื่อน ${name} ลง`} onClick={() => swap(i, i + 1)}><ArrowDown className="w-4 h-4" /></button>
      {!fixed && <button type="button" className={mini} aria-label={`ลบ ${name}`} onClick={() => onChange(value.filter((_, j) => j !== i))}><Trash2 className="w-4 h-4" /></button>}
    </span>
  );
  const room = value.length < (MAX_ITEMS[path] ?? 30);
  return (
    <div>
      <Head path={path} />
      <ul className="space-y-1.5">
        {value.map((x, i) => {
          if (x && typeof x === 'object') {
            const rec = x as Record<string, unknown>;
            const title = String(rec.title ?? rec.label ?? rec.name ?? rec.job ?? rec.q ?? i + 1);
            return (
              <li key={i} className="rounded-xl bg-white/[0.06]">
                <details>
                  <summary className="flex items-center gap-2 pl-4 pr-1 min-h-11 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                    <span className="flex-1 truncate text-[15px] underline decoration-zinc-600 underline-offset-4">{title || 'ยังไม่มีชื่อ'}</span>
                    <span onClick={(e) => e.preventDefault()}>{tools(i, title)}</span>
                  </summary>
                  <div className="px-4 pb-4 pt-1">
                    <SiteField path={path} value={x} onChange={(n) => onChange(value.map((y, j) => (j === i ? n : path === 'plans.items' && (n as { highlight?: boolean }).highlight ? { ...(y as object), highlight: false } : y)))} />
                  </div>
                </details>
              </li>
            );
          }
          const s = String(x);
          return (
            <li key={pick || fixed ? s : i} className="flex items-center gap-1 rounded-xl bg-white/[0.06] pl-4 pr-1 text-[15px]">
              {pick || fixed ? (
                <span className="flex-1 truncate">{fixed ? SECTION_NAMES[s] || s : pick.find((o) => o.id === s)?.name || s}</span>
              ) : (
                <input value={s} aria-label={`${nameOf(path)[0]} ข้อ ${i + 1}`} onChange={(e) => onChange(value.map((y, j) => (j === i ? e.target.value : y)))} className="flex-1 min-w-0 bg-transparent py-2.5 focus:outline-none" />
              )}
              {tools(i, s)}
            </li>
          );
        })}
      </ul>
      {!fixed && room && (pick ? (
        <select value="" aria-label={`เพิ่มเสียงใน${nameOf(path)[0]}`} onChange={(e) => e.target.value && onChange([...value, e.target.value])} className={`${field} mt-2 cursor-pointer`}>
          <option value="">เพิ่มเสียง</option>
          {pick.filter((o) => !value.includes(o.id)).map((o) => (
            <option key={o.id} value={o.id}>{o.name}</option>
          ))}
        </select>
      ) : (
        <button type="button" onClick={() => onChange([...value, NEW_ITEM[path] ?? ''])} className={addBtn}>
          <Plus className="w-4 h-4" /> เพิ่ม
        </button>
      ))}
    </div>
  );
};
