import { lazy, Suspense, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { AppShell } from './components/AppShell';
import { Logo } from './components/Logo';
import { ErrorBoundary } from './components/ErrorBoundary';
import { auth, googleProvider } from './lib/firebase';
import { ApiKeysPage } from './pages/ApiKeysPage';
import { InfoPage } from './pages/InfoPage';
import { HistoryPage } from './pages/HistoryPage';
import { LoginPage } from './pages/LoginPage';
import { draftKey, StudioPage } from './pages/StudioPage';
import { TokensPage } from './pages/TokensPage';
import {
  ensureUserProfile,
  fetchEnabledModels,
  fetchSystemConfig,
} from './services/firestoreService';
import { countVisit } from './services/live';
import { publicInfo } from './services/publicInfo';
import { clearQueue } from './services/queue';
import { previewPage, useSite } from './site/SiteContext';
import { parseStats } from './services/siteStats';
import type { AppPage, SystemConfig, TTSModel, UserProfile } from './types/studio';
import { isAdminEmail } from './utils/studioLogic';

// แยกหน้าแอดมินออกจากไฟล์ที่ผู้ใช้ทั่วไปโหลด
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));

function pageFromPathname(pathname: string): AppPage {
  if (pathname.startsWith('/admin')) return 'admin';
  if (pathname.startsWith('/history')) return 'history';
  if (pathname.startsWith('/plans') || pathname.startsWith('/tokens')) return 'tokens';
  // ไม่ใช้ /api เพราะบน Vercel เป็นที่อยู่ของเซิร์ฟเวอร์ รีเฟรชแล้วจะไม่ได้หน้าเว็บ
  if (pathname.startsWith('/developers')) return 'api';
  return 'studio';
}

function pathnameFromPage(page: AppPage): string {
  return { studio: '/', history: '/history', tokens: '/plans', api: '/developers', admin: '/admin' }[page];
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [models, setModels] = useState<TTSModel[]>([]);
  const [systemConfig, setSystemConfig] = useState<SystemConfig>({
    allowSignups: true,
    announcement: '',
  });
  const site = useSite();
  const [activePage, setActivePage] = useState<AppPage>(() =>
    previewPage && previewPage !== 'cover' ? (previewPage as AppPage) : pageFromPathname(window.location.pathname)
  );
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  useEffect(() => {
    const onPopState = () => setActivePage(pageFromPathname(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadConfig = async (fresh = true) => {
    const cfg = (!fresh && (await publicInfo())?.config) || (await fetchSystemConfig());
    setSystemConfig(cfg);
  };

  const loadModels = async () => {
    const enabledModels = await fetchEnabledModels();
    setModels(enabledModels);
  };

  useEffect(() => {
    void loadConfig(false);
    if (!previewPage) countVisit();
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setAuthReady(true);
        return;
      }

      try {
        const profile = await ensureUserProfile(fbUser);
        setUser(profile);
        await loadModels();
      } catch (err) {
        setLoginError(err instanceof Error ? err.message : 'ไม่สามารถเข้าสู่ระบบได้');
        await signOut(auth).catch(() => {});
        setUser(null);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  const handleNavigate = (page: AppPage) => {
    if (page === 'admin' && !isAdminEmail(user?.email)) return;
    setActivePage(page);
    const nextPath = pathnameFromPage(page);
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
  };

  const handleGoogleLogin = async () => {
    setLoginError('');
    setLoginLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setLoginError(
        err instanceof Error && err.message.includes('popup-closed-by-user')
          ? 'คุณปิดหน้าต่างเข้าสู่ระบบก่อนเสร็จสิ้น'
          : err instanceof Error
          ? err.message
          : 'เข้าสู่ระบบด้วย Google ไม่สำเร็จ'
      );
    } finally {
      setLoginLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    clearQueue();
    setUser(null);
    handleNavigate('studio');
  };

  /** เปิดสตูดิโอพร้อมข้อความที่เลือกจากประวัติ */
  const handleReuse = (text: string) => {
    if (user && text) localStorage.setItem(draftKey(user.uid), text);
    handleNavigate('studio');
  };

  const info = /^\/p\/([a-z0-9-]+)/.exec(window.location.pathname)?.[1];
  if (info || previewPage === 'page') return <InfoPage slug={info || ''} />;

  if (!authReady) {
    return (
      <div className="min-h-screen bg-black grid place-items-center">
        <Logo size={56} className="animate-pulse" />
        <span className="sr-only">กำลังโหลด zgen</span>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      {!user || previewPage === 'cover' ? (
        <LoginPage
          onLogin={() => void handleGoogleLogin()}
          loading={loginLoading}
          error={loginError}
          announcement={systemConfig.announcement}
          stats={parseStats(systemConfig.updatedBy)}
        />
      ) : site.maintenance.on && !isAdminEmail(user.email) ? (
        <div className="min-h-screen bg-black text-white grid place-items-center p-8">
          <div className="text-center space-y-6">
            <Logo size={72} className="mx-auto" />
            <p className="text-3xl sm:text-5xl font-bold leading-[1.4] [text-wrap:balance]">{site.maintenance.message}</p>
          </div>
        </div>
      ) : (
        <AppShell
          user={user}
          activePage={activePage}
          onNavigate={handleNavigate}
          onSignOut={() => void handleSignOut()}
          announcement={systemConfig.announcement}
        >
          {activePage === 'studio' && (
            <StudioPage
              user={user}
              models={models}
              onGenerated={() => {
                if (auth.currentUser && !user.unlimited) {
                  void ensureUserProfile(auth.currentUser).then(setUser).catch(() => {});
                }
              }}
            />
          )}
          {activePage === 'history' && <HistoryPage user={user} onReuse={handleReuse} />}
          {activePage === 'tokens' && <TokensPage user={user} />}
          {activePage === 'api' && <ApiKeysPage user={user} />}
          {activePage === 'admin' && isAdminEmail(user.email) && (
            <Suspense fallback={<p className="text-sm text-zinc-400">กำลังโหลด...</p>}>
            <AdminPage
              currentUser={user}
              onModelsChanged={() => void loadModels()}
              onSystemConfigChanged={() => void loadConfig()}
            />
            </Suspense>
          )}
        </AppShell>
      )}
    </ErrorBoundary>
  );
}
