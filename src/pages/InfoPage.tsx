import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { Logo } from '../components/Logo';
import { ThemeButton } from '../components/ThemeButton';
import { safeUrl } from '../site/content';
import { previewPage, useSite } from '../site/SiteContext';

/** ตัวหนา **...** และลิงก์ [ข้อความ](ที่อยู่) */
function inline(text: string): React.ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g).map((t, i) => {
    const bold = /^\*\*(.+)\*\*$/.exec(t);
    if (bold) return <strong key={i}>{bold[1]}</strong>;
    const link = /^\[(.+)\]\((.+)\)$/.exec(t);
    const url = link && safeUrl(link[2]);
    if (link && url) return <a key={i} href={url} className="underline underline-offset-4">{link[1]}</a>;
    return t;
  });
}

/** ข้อความจัดรูปแบบง่ายๆ: ## หัวข้อ, - รายการ, บรรทัดว่างคือย่อหน้าใหม่ */
export const RichText: React.FC<{ text: string }> = ({ text }) => {
  const out: React.ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (!list.length) return;
    const items = list;
    list = [];
    out.push(
      <ul key={out.length} className="list-disc pl-6 space-y-2">
        {items.map((x, i) => (
          <li key={i}>{inline(x)}</li>
        ))}
      </ul>
    );
  };
  text.split('\n').forEach((line) => {
    const s = line.trim();
    if (s.startsWith('- ')) return void list.push(s.slice(2));
    flush();
    if (s.startsWith('## ')) out.push(<h2 key={out.length} className="text-2xl font-bold pt-6">{inline(s.slice(3))}</h2>);
    else if (s) out.push(<p key={out.length}>{inline(s)}</p>);
  });
  flush();
  return <div className="space-y-4 text-lg leading-[1.8] text-zinc-300 [&_h2]:text-white [&_strong]:text-white [&_strong]:font-semibold break-words">{out}</div>;
};

export const SiteFooter: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { footer } = useSite();
  const links = footer.links.filter((l) => l.label && safeUrl(l.url));
  if (!footer.text && !links.length) return null;
  return (
    <footer className={`flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-zinc-400 ${className}`}>
      {footer.text && (
        <span className="flex items-center gap-3">
          <Logo size={24} />
          {footer.text}
        </span>
      )}
      {links.map((l, i) => (
        <a key={i} href={safeUrl(l.url)} {...(/^https?:/i.test(l.url) ? { target: '_blank', rel: 'noreferrer' } : {})} className="py-2 hover:text-white underline-offset-4 hover:underline">
          {l.label}
        </a>
      ))}
    </footer>
  );
};

/** หน้าที่แอดมินเขียนเอง เช่น ข้อตกลง และความเป็นส่วนตัว (/p/<ชื่อ>) เปิดได้โดยไม่ต้องล็อกอิน */
export const InfoPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { pages, brand } = useSite();
  const found = previewPage ? pages : pages.filter((p) => p.slug === slug);
  return (
    <div className="min-h-screen bg-black text-white px-5 sm:px-10">
      <header className="max-w-3xl mx-auto h-[72px] flex items-center justify-between">
        <a href="/" className="flex items-center gap-3">
          <Logo size={38} />
          <span className="text-2xl font-bold">{brand.name}</span>
        </a>
        <ThemeButton />
      </header>
      <main className="max-w-3xl mx-auto py-8 sm:py-14">
        {found.length === 0 && <h1 className="text-4xl font-bold">ไม่พบหน้านี้</h1>}
        {found.map((p) => (
          <article key={p.slug} className="pb-12">
            <h1 className="text-4xl sm:text-6xl font-bold leading-[1.3] mb-8 [text-wrap:balance]">{p.title}</h1>
            <RichText text={p.body} />
          </article>
        ))}
        <a href="/" className="inline-flex items-center gap-2 h-12 px-5 rounded-xl bg-white/[0.08] hover:bg-white/[0.15]">
          <ArrowLeft className="w-4 h-4" /> กลับหน้าแรก
        </a>
      </main>
      <SiteFooter className="max-w-3xl mx-auto pb-10" />
    </div>
  );
};
