import React, { useState } from 'react';
import {
  Coins,
  History,
  KeyRound,
  LogOut,
  Menu,
  Mic2,
  ShieldCheck,
  Volume2,
  X,
} from 'lucide-react';
import type { AppPage, UserProfile } from '../types/studio';
import { isAdminEmail } from '../utils/studioLogic';

interface AppShellProps {
  user: UserProfile;
  activePage: AppPage;
  onNavigate: (page: AppPage) => void;
  onSignOut: () => void;
  announcement?: string;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  user,
  activePage,
  onNavigate,
  onSignOut,
  announcement,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const showAdmin = isAdminEmail(user.email);

  const navItems: Array<{ id: AppPage; label: string; icon: React.ReactNode }> = [
    { id: 'studio', label: 'เจนเสียง', icon: <Mic2 className="w-4 h-4 shrink-0" /> },
    { id: 'history', label: 'ประวัติ', icon: <History className="w-4 h-4 shrink-0" /> },
    { id: 'tokens', label: 'โทเค็น', icon: <Coins className="w-4 h-4 shrink-0" /> },
    { id: 'api', label: 'API สำหรับ AI', icon: <KeyRound className="w-4 h-4 shrink-0" /> },
  ];

  if (showAdmin) {
    navItems.push({
      id: 'admin',
      label: 'ผู้ดูแลระบบ',
      icon: <ShieldCheck className="w-4 h-4 shrink-0" />,
    });
  }

  const handleNavClick = (page: AppPage) => {
    onNavigate(page);
    setMobileMenuOpen(false);
  };

  const currentLabel = navItems.find((item) => item.id === activePage)?.label || 'สตูดิโอ';

  return (
    <div className="min-h-screen bg-[#0B0D11] text-[#F4F4F5] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-white/[0.08] lg:bg-[#0F1218] lg:sticky lg:top-0 lg:h-screen">
        <div className="px-5 py-5 border-b border-white/[0.08] flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Volume2 className="w-4 h-4" />
          </div>
          <span className="font-semibold text-base tracking-tight text-white whitespace-nowrap">
            สตูดิโอเจนเสียง AI
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="เมนูหลัก">
          {navItems.map((item) => {
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-300 hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/[0.08] space-y-3">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>โทเค็นคงเหลือ</span>
            <span className="font-mono tabular-nums text-sm font-semibold text-amber-400">
              {user.unlimited ? '∞' : user.tokenBalance.toLocaleString()}
            </span>
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-white/10 shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center text-xs font-medium text-zinc-200 shrink-0">
                {user.displayName.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-white truncate">{user.displayName}</p>
              <p className="text-[11px] text-zinc-400 truncate">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="ออกจากระบบ"
              title="ออกจากระบบ"
              className="p-2 text-zinc-400 hover:text-white hover:bg-white/[0.06] rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Header (compact single row <= 15% height) */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#0F1218]/95 backdrop-blur border-b border-white/[0.08] px-4 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <Volume2 className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="font-semibold text-sm text-white truncate">สตูดิโอเจนเสียง AI</span>
          <span className="text-zinc-600" aria-hidden="true">/</span>
          <span className="text-xs text-zinc-400 truncate">{currentLabel}</span>
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-label={mobileMenuOpen ? 'ปิดเมนู' : 'เปิดเมนู'}
          aria-expanded={mobileMenuOpen}
          className="p-2 text-zinc-300 hover:text-white bg-white/[0.05] rounded-lg cursor-pointer shrink-0"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#0F1218] border-b border-white/[0.08] px-4 py-3 space-y-2 z-20">
          <nav className="space-y-1" aria-label="เมนูมือถือ">
            {navItems.map((item) => {
              const active = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-300 hover:bg-white/[0.05]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-white truncate">{user.displayName}</p>
              <p className="text-[11px] text-zinc-400 truncate">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="px-3 py-2 text-xs text-zinc-300 bg-white/[0.05] rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              ออกจากระบบ
            </button>
          </div>
        </div>
      )}

      {/* Main Content Viewport */}
      <main className="flex-1 min-w-0">
        {announcement && announcement.trim().length > 0 && (
          <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 sm:px-8 py-2.5 text-xs sm:text-sm text-amber-200">
            <span className="font-medium text-amber-400 mr-2">ประกาศ:</span>
            <span>{announcement}</span>
          </div>
        )}

        <div className="max-w-5xl mx-auto px-4 sm:px-8 py-6 sm:py-8">{children}</div>
      </main>
    </div>
  );
};
