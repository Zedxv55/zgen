import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getCache, setCache } from '../../services/localStore';
import { isPermissionError } from '../../services/voiceLibrary';
import { DEFAULT_SITE, mergeSite, type Site } from '../../site/content';
import { saveSite, useSetSite, useSite } from '../../site/SiteContext';
import { RulesHelp } from './RulesHelp';
import { SiteField } from './SiteForm';

type PageId = 'cover' | 'studio' | 'history' | 'plans' | 'api' | 'pages' | 'menu' | 'brand' | 'feedback' | 'limits';
interface PageDef {
  id: PageId;
  label: string;
  /** ส่วนของเนื้อหาที่แก้ในหน้านี้ */
  keys: Array<keyof Site>;
  preview: string;
  /** ช่องที่แก้ที่อื่น */
  skip?: string[];
}
const PAGES: PageDef[] = [
  { id: 'cover', label: 'หน้าปก', keys: ['cover'], preview: 'cover' },
  { id: 'studio', label: 'สตูดิโอ', keys: ['studio'], preview: 'studio', skip: ['hiddenVoices', 'voiceEdits'] },
  { id: 'history', label: 'ประวัติ', keys: ['history'], preview: 'history' },
  { id: 'plans', label: 'แพ็กเกจ', keys: ['plans'], preview: 'tokens' },
  { id: 'api', label: 'API', keys: ['api'], preview: 'api' },
  { id: 'pages', label: 'หน้าเพิ่มเติม', keys: ['pages'], preview: 'page' },
  { id: 'menu', label: 'เมนูและท้ายเว็บ', keys: ['nav', 'footer'], preview: 'studio' },
  { id: 'brand', label: 'ชื่อและโลโก้', keys: ['brand'], preview: 'cover' },
  { id: 'feedback', label: 'แจ้งปัญหา', keys: ['feedback'], preview: 'studio' },
  { id: 'limits', label: 'ลิมิตและเปิดปิด', keys: ['limits', 'maintenance'], preview: 'studio' },
];

interface Version {
  at: number;
  site: Site;
}
const VERSIONS = 'site-versions';

/** แก้ทุกหน้าของเว็บ เห็นผลทันทีในตัวอย่างข้างๆ กดเผยแพร่แล้วผู้ใช้ถึงจะเห็น */
export const AdminSite: React.FC<{ onNotice: (m: string) => void; onError: (m: string) => void }> = ({ onNotice, onError }) => {
  const live = useSite();
  const setLive = useSetSite();
  const [draft, setDraft] = useState<Site>(live);
  const [pageId, setPage] = useState<PageId>('cover');
  const [phone, setPhone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [needRules, setNeedRules] = useState(false);
  const [versions, setVersions] = useState<Version[]>([]);
  const frame = useRef<HTMLIFrameElement | null>(null);
  const pane = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.5);

  const page = PAGES.find((p) => p.id === pageId) || PAGES[0];
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(live), [draft, live]);

  useEffect(() => {
    getCache<Version[]>(VERSIONS).then((v) => v && setVersions(v)).catch(() => {});
  }, []);

  // เนื้อหาจริงโหลดมาทีหลัง ถ้ายังไม่ได้แก้อะไรให้ใช้ของล่าสุด
  const lastLive = useRef(live);
  useEffect(() => {
    if (JSON.stringify(draft) === JSON.stringify(lastLive.current)) setDraft(live);
    lastLive.current = live;
  }, [live]);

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

  const publish = async () => {
    setSaving(true);
    try {
      const site = mergeSite(draft);
      await saveSite(site);
      // เก็บของเดิมไว้ย้อนกลับ
      const next = [{ at: Date.now(), site: live }, ...versions].slice(0, 15);
      setVersions(next);
      void setCache(VERSIONS, next).catch(() => {});
      setDraft(site);
      lastLive.current = site;
      setLive(site);
      onNotice('เผยแพร่แล้ว ผู้ใช้จะเห็นเมื่อเปิดหรือรีเฟรชเว็บ');
    } catch (err) {
      if (isPermissionError(err)) setNeedRules(true);
      else onError(err instanceof Error && err.message.startsWith('เนื้อหา') ? err.message : 'เผยแพร่ไม่สำเร็จ ลองใหม่อีกครั้ง');
    } finally {
      setSaving(false);
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(live, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `zgen-site-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const upload = async (f?: File) => {
    if (!f) return;
    try {
      const raw = JSON.parse(await f.text());
      if (!raw || typeof raw !== 'object' || !('cover' in raw)) throw new Error();
      setDraft(mergeSite(raw));
      onNotice('โหลดไฟล์สำรองแล้ว ดูตัวอย่างก่อนกดเผยแพร่');
    } catch {
      onError('ไฟล์นี้ไม่ใช่ไฟล์สำรองของ zgen');
    }
  };

  const reset = () => {
    if (!window.confirm(`คืนค่าเริ่มต้นของ "${page.label}"? ยังไม่มีผลจนกว่าจะเผยแพร่`)) return;
    setDraft((d) => {
      const next = { ...d } as Record<string, unknown>;
      for (const k of page.keys) next[k] = DEFAULT_SITE[k];
      if (page.id === 'studio') next.studio = { ...DEFAULT_SITE.studio, hiddenVoices: d.studio.hiddenVoices, voiceEdits: d.studio.voiceEdits };
      return next as Site;
    });
  };

  return (
    <div className="space-y-5">
      {needRules && <RulesHelp feature="การแก้หน้าเว็บ" />}

      <div className="flex flex-wrap items-center gap-2">
        {PAGES.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={pageId === id} onClick={() => setPage(id)} className={`h-11 px-4 rounded-xl text-[15px] whitespace-nowrap cursor-pointer ${pageId === id ? 'bg-white text-black font-medium' : 'bg-white/[0.08] hover:bg-white/[0.15]'}`}>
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

      <div className="grid grid-cols-[minmax(0,1fr)] xl:grid-cols-[420px_minmax(0,1fr)] gap-6 items-start">
        <div className="min-w-0 space-y-3">
          <div className="rounded-2xl bg-panel p-5 space-y-5">
            {page.keys.map((k) => {
              const v = draft[k];
              if (Array.isArray(v)) return <SiteField key={k} path={k} value={v} onChange={(n) => setDraft((d) => ({ ...d, [k]: n }))} />;
              return Object.entries(v).map(([f, x]) =>
                page.skip?.includes(f) ? null : (
                  <SiteField key={`${k}.${f}`} path={`${k}.${f}`} value={x} onChange={(n) => setDraft((d) => ({ ...d, [k]: { ...(d[k] as object), [f]: n } }))} />
                )
              );
            })}
            {page.id === 'studio' && <p className="text-sm text-zinc-400">เปลี่ยนชื่อ ซ่อน หรือติดมงกุฎให้เสียง ทำที่แท็บ "เสียง"</p>}
            <button type="button" onClick={reset} className="text-[15px] text-zinc-400 hover:text-white underline underline-offset-4 cursor-pointer">
              คืนค่าเริ่มต้นของหน้านี้
            </button>
          </div>

          <details className="rounded-2xl bg-panel p-5">
            <summary className="cursor-pointer text-[15px]">สำรองและย้อนกลับ</summary>
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={download} className="h-11 px-4 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] text-[15px] cursor-pointer">โหลดไฟล์สำรอง</button>
                <label className="h-11 px-4 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] text-[15px] grid place-items-center cursor-pointer has-[:focus-visible]:outline-2">
                  เปิดไฟล์สำรอง
                  <input
                    type="file"
                    accept="application/json,.json"
                    className="sr-only"
                    onChange={(e) => {
                      void upload(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              {versions.length === 0 ? (
                <p className="text-sm text-zinc-400">เผยแพร่ครั้งต่อไป ของเดิมจะมาอยู่ตรงนี้ให้ย้อนกลับได้</p>
              ) : (
                <ul className="space-y-1">
                  {versions.map((v) => (
                    <li key={v.at} className="flex items-center justify-between gap-3 text-[15px]">
                      <span className="text-zinc-300">ก่อน {new Date(v.at).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                      <button type="button" onClick={() => (setDraft(mergeSite(v.site)), onNotice('ย้อนแล้ว ดูตัวอย่างก่อนกดเผยแพร่'))} className="h-10 px-3 rounded-lg hover:bg-white/10 underline underline-offset-4 cursor-pointer">
                        ย้อนกลับ
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </details>
        </div>

        <div className="min-w-0 xl:sticky xl:top-6">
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
              key={page.preview}
              title="ตัวอย่างหน้าเว็บ"
              src={`/?preview=${page.preview}`}
              style={{ width, height: `${70 / scale}vh`, transform: `scale(${scale})`, transformOrigin: 'top center' }}
              className="shrink-0 border-0"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
