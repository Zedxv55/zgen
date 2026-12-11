import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Crown, Flame, Heart, Search, Trash2, X } from 'lucide-react';
import type { VoiceItem, VoicePool } from '../data/voices';
import { usesLabel } from '../services/live';
import { usePreview } from '../utils/usePreview';
import { VOICE_CATEGORIES } from '../utils/studioLogic';
import { PreviewAvatar } from './VoiceAvatar';

export type BrowserTab = 'thai' | 'world' | 'fav' | 'mine';

interface VoiceBrowserProps {
  tab: BrowserTab;
  onTab: (tab: BrowserTab) => void;
  onClose: () => void;
  voices: VoiceItem[];
  /** ยอดใช้ของแต่ละเสียง ว่าง = ไม่แสดง */
  uses: Record<string, number>;
  poolNames: Partial<Record<VoicePool, string>>;
  selectedId: string;
  onSelect: (v: VoiceItem) => void;
  favorites: string[];
  onToggleFavorite: (id: string) => void;
  onDeleteMine: (id: string) => void;
  /** แผงอัดเสียงตัวเอง แสดงในแท็บ "เสียงของฉัน" */
  clonePanel: React.ReactNode;
}

const PAGE = 36;
/** ภาษาที่คนไทยใช้บ่อย แสดงก่อน */
const POPULAR = ['en', 'ja', 'ko', 'zh', 'lo', 'vi', 'my', 'km', 'id', 'ms', 'fr', 'de', 'es'];
const rank = (lang: string) => (POPULAR.indexOf(lang) + 1 || 99);
const chip = (on: boolean) =>
  `h-11 px-4 rounded-full text-[15px] whitespace-nowrap transition-colors cursor-pointer border ${
    on ? 'bg-zinc-100 text-zinc-950 border-zinc-100 font-medium' : 'border-white/10 text-zinc-300 hover:border-white/25 hover:text-white'
  }`;
const selectCls =
  'h-11 rounded-full bg-black border border-white/10 hover:border-white/25 pl-4 pr-8 text-[15px] text-zinc-200 cursor-pointer focus:outline-none focus-visible:border-brand-400';

export const VoiceBrowser: React.FC<VoiceBrowserProps> = (props) => {
  const { tab, onTab, onClose, voices, uses, poolNames, selectedId, favorites } = props;
  const dialog = useRef<HTMLDialogElement | null>(null);
  const preview = usePreview();
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('');
  const [gender, setGender] = useState('');
  const [lang, setLang] = useState('');
  const [pool, setPool] = useState<VoicePool | 'all'>('all');
  const [sort, setSort] = useState<'pick' | 'hot' | 'name'>('pick');
  const [shown, setShown] = useState(PAGE);
  const hasUses = Object.keys(uses).length > 0;

  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  useEffect(() => setShown(PAGE), [query, cat, gender, lang, pool, sort, tab]);

  const inTab = useMemo(
    () =>
      [...voices].sort((a, b) => (tab === 'world' ? rank(a.lang) - rank(b.lang) : 0)).filter((v) =>
        tab === 'fav' ? favorites.includes(v.id) : tab === 'mine' ? v.kind === 'mine' : tab === 'thai' ? v.thai && v.kind !== 'mine' && !v.id.startsWith('w-') : v.id.startsWith('w-')
      ),
    [voices, tab, favorites]
  );

  const langs = useMemo(() => {
    const m = new Map<string, string>();
    voices.filter((v) => v.id.startsWith('w-')).forEach((v) => m.set(v.lang, v.langName));
    return [...m].sort((a, b) => a[1].localeCompare(b[1], 'th'));
  }, [voices]);

  const q = query.trim().toLowerCase();
  const filtered = inTab.filter(
    (v) =>
      (tab === 'mine' || pool === 'all' || v.pool === pool) &&
      (!cat || tab === 'mine' || v.cats.includes(cat)) &&
      (!gender || v.gender === gender) &&
      (tab !== 'world' || !lang || v.lang === lang) &&
      (!q || `${v.name} ${v.desc} ${v.langName} ${v.region} ${v.badge || ''}`.toLowerCase().includes(q))
  );
  if (sort === 'hot') filtered.sort((a, b) => (uses[b.id] || 0) - (uses[a.id] || 0));
  if (sort === 'name') filtered.sort((a, b) => a.name.localeCompare(b.name, 'th'));
  const cats = VOICE_CATEGORIES.filter((c) => inTab.some((v) => v.cats.includes(c.id)));
  const pools = (Object.keys(poolNames) as VoicePool[]).filter((p) => inTab.some((v) => v.pool === p));

  const reset = () => {
    setQuery('');
    setCat('');
    setGender('');
    setLang('');
    setPool('all');
  };

  const tabs: Array<[BrowserTab, string]> = [
    ['thai', 'เสียงไทย'],
    ...(langs.length ? [['world', 'ทั่วโลก'] as [BrowserTab, string]] : []),
    ['fav', 'ที่ชอบ'],
    ['mine', 'เสียงของฉัน'],
  ];

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      aria-label="เลือกเสียง"
      className="m-0 sm:m-auto p-0 w-full max-w-none sm:w-[min(1120px,94vw)] h-dvh max-h-none sm:h-[min(820px,90dvh)] sm:rounded-[28px] bg-panel text-zinc-100 backdrop:bg-[#000]/80"
    >
      <div className="h-full flex flex-col">
        <header className="px-4 sm:px-6 pt-4 pb-3 space-y-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <div role="tablist" aria-label="กลุ่มเสียง" className="flex gap-5 overflow-x-auto flex-1 min-w-0 [scrollbar-width:none]">
              {tabs.map(([id, label]) => (
                <button
                  key={id}
                  role="tab"
                  aria-selected={tab === id}
                  type="button"
                  onClick={() => {
                    onTab(id);
                    setCat('');
                    setPool('all');
                  }}
                  className={`py-2 text-lg whitespace-nowrap cursor-pointer border-b-2 ${
                    tab === id ? 'border-brand-400 text-white font-semibold' : 'border-transparent text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => dialog.current?.close()} aria-label="ปิด" className="w-11 h-11 -mr-2 grid place-items-center rounded-lg text-zinc-400 hover:text-white cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>

          {tab !== 'mine' && (
            <>
              <div className="flex flex-wrap gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="ค้นหาชื่อ น้ำเสียง หรือภาษา"
                    aria-label="ค้นหาเสียง"
                    className="w-full h-11 bg-black border border-white/10 focus:border-brand-400/70 focus:outline-none rounded-full pl-10 pr-4 text-base placeholder:text-zinc-500"
                  />
                </div>
                {tab === 'world' && (
                  <select aria-label="ภาษา" value={lang} onChange={(e) => setLang(e.target.value)} className={selectCls}>
                    <option value="">ทุกภาษา ({langs.length})</option>
                    {langs.map(([id, name]) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </select>
                )}
                {hasUses && (
                  <select aria-label="เรียงตาม" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className={selectCls}>
                    <option value="pick">แนะนำ</option>
                    <option value="hot">ยอดฮิต</option>
                    <option value="name">ชื่อ</option>
                  </select>
                )}
                <select aria-label="เพศของเสียง" value={gender} onChange={(e) => setGender(e.target.value)} className={selectCls}>
                  <option value="">ชายและหญิง</option>
                  <option value="f">เสียงหญิง</option>
                  <option value="m">เสียงชาย</option>
                </select>
                {pools.length > 1 && (
                  <select aria-label="รุ่น" value={pool} onChange={(e) => setPool(e.target.value as VoicePool | 'all')} className={selectCls}>
                    <option value="all">ทุกรุ่น</option>
                    {pools.map((p) => (
                      <option key={p} value={p}>
                        {poolNames[p]}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              {cats.length > 1 && (
                <div className="flex gap-2 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 pb-0.5 [scrollbar-width:none]" role="group" aria-label="หมวดหมู่">
                  <button type="button" aria-pressed={!cat} onClick={() => setCat('')} className={chip(!cat)}>
                    ทุกหมวด
                  </button>
                  {cats.map((c) => (
                    <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => setCat(cat === c.id ? '' : c.id)} className={chip(cat === c.id)}>
                      {c.label}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </header>

        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
          {tab === 'mine' && <div className="mb-5">{props.clonePanel}</div>}
          {tab !== 'mine' && (
            <p className="text-[13px] text-zinc-400 mb-3" aria-live="polite">
              {filtered.length.toLocaleString()} เสียง
            </p>
          )}

          {filtered.length === 0 && tab !== 'mine' && (
            <div className="py-14 text-center space-y-3">
              <p className="text-sm text-zinc-300">
                {tab === 'fav' && inTab.length === 0 ? 'กดรูปหัวใจที่เสียงไหนก็ได้ เพื่อเก็บไว้ที่นี่' : 'ไม่พบเสียงที่ตรงกับตัวกรอง'}
              </p>
              <button type="button" onClick={tab === 'fav' && inTab.length === 0 ? () => onTab('thai') : reset} className={chip(false)}>
                {tab === 'fav' && inTab.length === 0 ? 'ดูเสียงไทย' : 'ล้างตัวกรอง'}
              </button>
            </div>
          )}

          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {filtered.slice(0, shown).map((v, i) => {
              const on = v.id === selectedId;
              const fav = favorites.includes(v.id);
              return (
                <li
                  key={v.id}
                  className={`relative flex items-center gap-3.5 p-3 rounded-2xl border-2 transition-colors ${
                    on ? 'border-white bg-white/10' : 'border-transparent bg-white/[0.06] hover:bg-white/[0.12]'
                  }`}
                >
                  <div className="relative z-10">
                    <PreviewAvatar id={v.id} name={v.name} size={52} state={preview.stateOf(v.id)} onToggle={() => preview.toggle(v.id, v.previewUrl)} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 text-base font-semibold text-white">
                      {v.featured && <Crown className="w-4 h-4 shrink-0 text-gold fill-current" aria-label="เสียงเด่น" />}
                      {sort === 'hot' && i < 3 && uses[v.id] > 0 && <span className="shrink-0 text-gold tabular-nums">{i + 1}</span>}
                      <span className="truncate">{v.name}</span>
                      {on && <Check className="w-4 h-4 shrink-0 text-brand-400" aria-label="เลือกอยู่" />}
                    </p>
                    <p className="text-[13px] text-zinc-400 truncate">
                      {preview.failedId === v.id ? 'เล่นตัวอย่างไม่ได้ ลองอีกครั้ง' : v.desc || [v.langName, v.region].filter(Boolean).join(' · ')}
                    </p>
                    <p className="text-xs text-zinc-500 truncate mt-0.5">
                      {uses[v.id] > 0 && (
                        <span className="text-zinc-300 tabular-nums">
                          <Flame className="inline w-3.5 h-3.5 -mt-0.5 mr-1" aria-hidden="true" />
                          {usesLabel(uses[v.id])} ·{' '}
                        </span>
                      )}
                      {[poolNames[v.pool], v.gender && (v.gender === 'f' ? 'หญิง' : 'ชาย')].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => props.onSelect(v)}
                    aria-label={`ใช้เสียง ${v.name}`}
                    className="absolute inset-0 rounded-xl cursor-pointer focus-visible:outline-2 focus-visible:outline-brand-400"
                  />
                  {v.kind === 'mine' ? (
                    <button type="button" onClick={() => props.onDeleteMine(v.id)} aria-label={`ลบเสียง ${v.name}`} className="relative z-10 w-11 h-11 -mr-1.5 grid place-items-center text-zinc-400 hover:text-red-400 cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  ) : (
                    <button type="button" onClick={() => props.onToggleFavorite(v.id)} aria-pressed={fav} aria-label={`เก็บเสียง ${v.name} ไว้ที่ชอบ`} className="relative z-10 w-11 h-11 -mr-1.5 grid place-items-center text-zinc-400 hover:text-white cursor-pointer">
                      <Heart className={`w-4 h-4 ${fav ? 'fill-brand-400 text-brand-400' : ''}`} />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          {filtered.length > shown && (
            <div className="pt-5 text-center">
              <button type="button" onClick={() => setShown((n) => n + PAGE)} className={chip(false)}>
                แสดงเพิ่มอีก {Math.min(PAGE, filtered.length - shown)} เสียง
              </button>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
};
