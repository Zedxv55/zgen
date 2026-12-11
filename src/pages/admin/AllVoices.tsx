import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crown, Eye, EyeOff, Search } from 'lucide-react';
import { PreviewAvatar } from '../../components/VoiceAvatar';
import { ALL_VOICES } from '../../data/voices';
import { usesLabel, useVoiceUses } from '../../services/live';
import { isPermissionError } from '../../services/voiceLibrary';
import type { VoiceEdit } from '../../site/content';
import { saveSite, useSetSite, useSite } from '../../site/SiteContext';
import { usePreview } from '../../utils/usePreview';
import { RulesHelp } from './RulesHelp';

const PAGE = 40;
const OURS = new Set(ALL_VOICES.map((v) => v.id));

/** เปลี่ยนชื่อ คำอธิบาย ติดมงกุฎ หรือซ่อนเสียงของเว็บทั้ง 345 เสียง */
export const AllVoices: React.FC<{ onNotice: (m: string) => void; onError: (m: string) => void }> = ({ onNotice, onError }) => {
  const site = useSite();
  const setSite = useSetSite();
  const preview = usePreview();
  const uses = useVoiceUses();
  const [edits, setEdits] = useState<VoiceEdit[]>(() => site.studio.voiceEdits.filter((e) => OURS.has(e.id)));
  const [hidden, setHidden] = useState<string[]>(site.studio.hiddenVoices);
  const [search, setSearch] = useState('');
  const [only, setOnly] = useState<'all' | 'hot' | 'edited' | 'hidden'>('all');
  const [count, setCount] = useState(PAGE);
  const [needRules, setNeedRules] = useState(false);
  const [saving, setSaving] = useState(false);

  const savedEdits = site.studio.voiceEdits.filter((e) => OURS.has(e.id));
  const dirty = JSON.stringify([edits, hidden]) !== JSON.stringify([savedEdits, site.studio.hiddenVoices]);

  // เนื้อหาล่าสุดโหลดมาทีหลัง และยังไม่ได้แก้อะไร ให้ใช้ของล่าสุด
  const base = useRef(JSON.stringify([savedEdits, site.studio.hiddenVoices]));
  useEffect(() => {
    if (JSON.stringify([edits, hidden]) === base.current) {
      setEdits(savedEdits);
      setHidden(site.studio.hiddenVoices);
    }
    base.current = JSON.stringify([savedEdits, site.studio.hiddenVoices]);
  }, [site]);
  const q = search.trim().toLowerCase();
  const list = useMemo(
    () => {
      const found = ALL_VOICES.filter((v) => {
        const e = edits.find((x) => x.id === v.id);
        if (only === 'edited' && !e) return false;
        if (only === 'hidden' && !hidden.includes(v.id)) return false;
        return !q || `${v.name} ${e?.name || ''} ${v.langName} ${v.desc} ${v.id}`.toLowerCase().includes(q);
      });
      return only === 'hot' ? found.filter((v) => uses[v.id] > 0).sort((a, b) => uses[b.id] - uses[a.id]) : found;
    },
    [q, only, edits, hidden, uses]
  );

  const edit = (id: string, patch: Partial<VoiceEdit>) => {
    const v = ALL_VOICES.find((x) => x.id === id);
    if (!v) return;
    setEdits((all) => {
      const old = all.find((x) => x.id === id) || { id, name: '', desc: '', crown: Boolean(v.featured) };
      const next = { ...old, ...patch };
      const rest = all.filter((x) => x.id !== id);
      // เหมือนของเดิมทุกอย่าง ไม่ต้องเก็บ
      return !next.name && !next.desc && next.crown === Boolean(v.featured) ? rest : [...rest, next];
    });
  };

  const save = async () => {
    setSaving(true);
    try {
      const next = { ...site, studio: { ...site.studio, voiceEdits: [...site.studio.voiceEdits.filter((e) => !OURS.has(e.id)), ...edits], hiddenVoices: hidden } };
      await saveSite(next);
      setSite(next);
      onNotice('บันทึกเสียงแล้ว');
    } catch (err) {
      if (isPermissionError(err)) setNeedRules(true);
      else onError('บันทึกไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };

  const icon = 'w-11 h-11 grid place-items-center rounded-xl hover:bg-white/10 cursor-pointer';
  const input = 'w-full bg-transparent rounded-lg px-2 -mx-2 hover:bg-white/[0.06] focus:bg-black focus:outline-none';

  return (
    <section className="space-y-4">
      {needRules && <RulesHelp feature="การแก้เสียง" />}
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-2xl font-bold mr-auto">เสียงของเว็บทั้งหมด {ALL_VOICES.length}</h2>
        <button type="button" onClick={() => void save()} disabled={!dirty || saving} className="h-11 px-6 rounded-xl bg-white text-black font-bold cursor-pointer disabled:bg-zinc-800 disabled:text-zinc-400 disabled:cursor-not-allowed">
          {saving ? 'กำลังบันทึก' : dirty ? 'บันทึก' : 'บันทึกแล้ว'}
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-5 h-5 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input type="search" value={search} onChange={(e) => (setSearch(e.target.value), setCount(PAGE))} placeholder="ค้นหาชื่อหรือภาษา" aria-label="ค้นหาเสียง" className="w-full h-12 rounded-xl bg-panel pl-12 pr-4 text-base placeholder:text-zinc-500" />
        </div>
        <select value={only} onChange={(e) => setOnly(e.target.value as typeof only)} aria-label="กรองเสียง" className="h-12 rounded-xl bg-panel px-4 cursor-pointer">
          <option value="all">ทุกเสียง</option>
          <option value="hot">ยอดฮิต</option>
          <option value="edited">ที่แก้ไว้ ({edits.length})</option>
          <option value="hidden">ที่ซ่อนไว้ ({hidden.length})</option>
        </select>
      </div>
      <ul className="grid lg:grid-cols-2 gap-2">
        {list.slice(0, count).map((v) => {
          const e = edits.find((x) => x.id === v.id);
          const off = hidden.includes(v.id);
          const crown = e ? e.crown : Boolean(v.featured);
          return (
            <li key={v.id} className={`flex items-center gap-3 rounded-2xl bg-panel p-3 ${off ? 'opacity-50' : ''}`}>
              <PreviewAvatar id={v.id} name={v.name} size={48} state={preview.stateOf(v.id)} onToggle={() => preview.toggle(v.id, v.previewUrl)} />
              <div className="flex-1 min-w-0">
                <input value={e?.name || v.name} maxLength={60} aria-label={`ชื่อเสียง ${v.name}`} onChange={(x) => edit(v.id, { name: x.target.value === v.name ? '' : x.target.value })} className={`${input} text-[17px] font-semibold`} />
                <input value={e?.desc || v.desc} maxLength={120} placeholder={`${v.langName} เพิ่มคำอธิบาย`} aria-label={`คำอธิบาย ${v.name}`} onChange={(x) => edit(v.id, { desc: x.target.value === v.desc ? '' : x.target.value })} className={`${input} text-sm text-zinc-400 placeholder:text-zinc-500`} />
                {uses[v.id] > 0 && <p className="text-sm text-zinc-400 tabular-nums">{usesLabel(uses[v.id])}</p>}
              </div>
              <button type="button" className={icon} aria-pressed={crown} aria-label={`มงกุฎ ${v.name}`} title="ติดมงกุฎ" onClick={() => edit(v.id, { crown: !crown })}>
                <Crown className={`w-5 h-5 ${crown ? 'text-gold fill-current' : 'text-zinc-500'}`} />
              </button>
              <button type="button" className={icon} aria-pressed={off} aria-label={off ? `แสดง ${v.name}` : `ซ่อน ${v.name}`} title={off ? 'แสดงให้ผู้ใช้' : 'ซ่อนจากผู้ใช้'} onClick={() => setHidden((h) => (off ? h.filter((x) => x !== v.id) : [...h, v.id]))}>
                {off ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </li>
          );
        })}
      </ul>
      {list.length === 0 && <p className="text-zinc-400">ไม่เจอเสียงนี้</p>}
      {list.length > count && (
        <button type="button" onClick={() => setCount((n) => n + PAGE)} className="h-11 px-4 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] text-[15px] cursor-pointer">
          ดูเพิ่ม (อีก {list.length - count} เสียง)
        </button>
      )}
    </section>
  );
};
