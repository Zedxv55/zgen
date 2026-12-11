import React, { useState } from 'react';
import { Coins, ExternalLink, History, KeyRound, LogOut, MessageCircle, Mic2, ShieldCheck } from 'lucide-react';
import type { AppPage, UserProfile } from '../types/studio';
import { SiteFooter } from '../pages/InfoPage';
import { safeUrl } from '../site/content';
import { useSite } from '../site/SiteContext';
import { isAdminEmail } from '../utils/studioLogic';
import { FeedbackDialog } from './Feedback';
import { ThemeButton } from './ThemeButton';
import { Logo } from './Logo';

interface AppShellProps {
  user: UserProfile;
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  onSignOut: () => void;
  announcement?: string;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ user, activePage, onNavigate, onSignOut, announcement, children }) => {
  const { nav, brand, feedback } = useSite();
  const [talking, setTalking] = useState(false);
  const icons = { studio: Mic2, history: History, tokens: Coins, api: KeyRound, link: ExternalLink };
  const items: Array<{ id: AppPage | 'link'; label: string; Icon: typeof Mic2; url?: string }> = [
    ...nav
      .filter((n) => n.show && n.label && (n.page !== 'link' || safeUrl(n.url)))
      .map((n) => ({ id: n.page, label: n.label, Icon: icons[n.page], url: safeUrl(n.url) })),
    ...(isAdminEmail(user.email) ? [{ id: 'admin' as AppPage, label: 'แอดมิน', Icon: ShieldCheck }] : []),
  ];

  const navButton = ({ id, label, Icon, url }: (typeof items)[number]) => {
    const on = activePage === id;
    return (
      <button
        key={id + label}
        type="button"
        aria-current={on ? 'page' : undefined}
        onClick={() => (id === 'link' ? (url?.startsWith('/') ? window.location.assign(url) : window.open(url, '_blank', 'noopener')) : onNavigate(id))}
        className={`flex flex-col items-center justify-center gap-1 flex-1 lg:flex-none lg:w-full h-16 rounded-2xl text-[13px] cursor-pointer transition-colors ${
          on ? 'text-white lg:bg-white/10 font-medium' : 'text-zinc-400 hover:text-white'
        }`}
      >
        <Icon className="w-[22px] h-[22px]" strokeWidth={on ? 2.4 : 1.8} />
        {label}
      </button>
    );
  };

  const avatar = user.photoURL ? (
    <img src={user.photoURL} alt="" referrerPolicy="no-referrer" className="w-9 h-9 rounded-full object-cover" />
  ) : (
    <span className="w-9 h-9 rounded-full bg-zinc-800 grid place-items-center text-sm font-medium">
      {user.displayName.slice(0, 1).toUpperCase()}
    </span>
  );

  return (
    <div className="min-h-screen bg-black text-white lg:flex">
      {/* คอม: แถบเมนูแคบด้านซ้าย */}
      <aside className="hidden lg:flex w-[104px] shrink-0 flex-col items-center sticky top-0 h-screen px-3 py-5 border-r border-white/10">
        <button type="button" onClick={() => onNavigate('studio')} aria-label="หน้าแรก zgen" className="cursor-pointer rounded-xl mb-7">
          <Logo size={44} />
        </button>
        <nav className="w-full space-y-1.5" aria-label="เมนูหลัก">
          {items.map(navButton)}
        </nav>
        <div className="mt-auto w-full flex flex-col items-center gap-2">
          <span title={`${user.displayName} (${user.email})`}>{avatar}</span>
          {feedback.on && (
            <button type="button" onClick={() => setTalking(true)} className="w-full h-11 rounded-xl text-[13px] text-zinc-400 hover:text-white flex items-center justify-center gap-1.5 cursor-pointer">
              <MessageCircle className="w-4 h-4 shrink-0" /> {feedback.button}
            </button>
          )}
          <ThemeButton label />
          <button
            type="button"
            onClick={onSignOut}
            className="w-full h-11 rounded-xl text-[13px] text-zinc-400 hover:text-white flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> ออก
          </button>
        </div>
      </aside>

      {/* มือถือ: หัวเว็บกับเมนูล่าง */}
      <header className="lg:hidden h-16 px-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Logo size={34} />
          <span className="text-xl font-bold">{brand.name}</span>
        </div>
        <div className="flex items-center gap-1">
          {feedback.on && (
            <button type="button" onClick={() => setTalking(true)} aria-label={feedback.button} title={feedback.button} className="w-11 h-11 grid place-items-center text-zinc-400 hover:text-white cursor-pointer">
              <MessageCircle className="w-5 h-5" />
            </button>
          )}
          <ThemeButton />
          {avatar}
          <button type="button" onClick={onSignOut} aria-label="ออกจากระบบ" className="w-11 h-11 grid place-items-center text-zinc-400 hover:text-white cursor-pointer">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="flex-1 min-w-0 pb-24 lg:pb-0">
        {announcement?.trim() && <p className="bg-white text-black text-sm px-5 sm:px-8 py-2.5">{announcement}</p>}
        <div className={`${activePage === 'admin' ? 'max-w-[1400px]' : 'max-w-5xl'} mx-auto px-4 sm:px-8 py-2 sm:py-8`}>{children}</div>
        {activePage !== 'admin' && <SiteFooter className="max-w-5xl mx-auto px-4 sm:px-8 py-8" />}
      </main>

      <nav
        aria-label="เมนูมือถือ"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-black border-t border-white/15 flex px-2 pb-[env(safe-area-inset-bottom)]"
      >
        {items.map(navButton)}
      </nav>
      {talking && <FeedbackDialog user={user} onClose={() => setTalking(false)} />}
    </div>
  );
};
