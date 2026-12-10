import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { auth, googleProvider } from './lib/firebase';
import { AdminPage } from './pages/AdminPage';
import { ApiKeysPage } from './pages/ApiKeysPage';
import { HistoryPage } from './pages/HistoryPage';
import { LoginPage } from './pages/LoginPage';
import { StudioPage } from './pages/StudioPage';
import { TokensPage } from './pages/TokensPage';
import {
  ensureUserProfile,
  fetchEnabledModels,
  fetchSystemConfig,
  seedDefaultModelsIfEmpty,
} from './services/firestoreService';
import type { AppPage, SystemConfig, TTSModel, UserProfile } from './types/studio';
import { isAdminEmail } from './utils/studioLogic';

function pageFromPathname(pathname: string): AppPage {
  if (pathname.startsWith('/admin')) return 'admin';
  if (pathname.startsWith('/history')) return 'history';
  if (pathname.startsWith('/tokens')) return 'tokens';
  if (pathname.startsWith('/api')) return 'api';
  return 'studio';
}

function pathnameFromPage(page: AppPage): string {
  if (page === 'studio') return '/';
  return `/${page}`;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [models, setModels] = useState<TTSModel[]>([]);
  const [systemConfig, setSystemConfig] = useState<SystemConfig>({
    allowSignups: true,
    announcement: '',
  });
  const [activePage, setActivePage] = useState<AppPage>(() =>
    pageFromPathname(window.location.pathname)
  );
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  useEffect(() => {
    const onPopState = () => setActivePage(pageFromPathname(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadConfig = async () => {
    const cfg = await fetchSystemConfig();
    setSystemConfig(cfg);
  };

  const loadModels = async (email?: string | null) => {
    if (isAdminEmail(email)) {
      await seedDefaultModelsIfEmpty(email).catch(() => {});
    }
    const enabledModels = await fetchEnabledModels();
    setModels(enabledModels);
  };

  useEffect(() => {
    void loadConfig();
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setAuthReady(true);
        return;
      }

      try {
        const profile = await ensureUserProfile(fbUser);
        setUser(profile);
        await loadModels(fbUser.email);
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
    setUser(null);
    handleNavigate('studio');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0B0D11] text-zinc-400 flex items-center justify-center text-sm">
        กำลังโหลดสตูดิโอเจนเสียง AI...
      </div>
    );
  }

  return (
    <ErrorBoundary>
      {!user ? (
        <LoginPage
          onLogin={() => void handleGoogleLogin()}
          loading={loginLoading}
          error={loginError}
          announcement={systemConfig.announcement}
        />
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
                if (auth.currentUser) {
                  void ensureUserProfile(auth.currentUser).then(setUser).catch(() => {});
                }
              }}
            />
          )}
          {activePage === 'history' && <HistoryPage user={user} />}
          {activePage === 'tokens' && <TokensPage user={user} models={models} />}
          {activePage === 'api' && <ApiKeysPage user={user} />}
          {activePage === 'admin' && (
            <AdminPage
              currentUser={user}
              onModelsChanged={() => void loadModels(user.email)}
              onSystemConfigChanged={() => void loadConfig()}
            />
          )}
        </AppShell>
      )}
    </ErrorBoundary>
  );
}
