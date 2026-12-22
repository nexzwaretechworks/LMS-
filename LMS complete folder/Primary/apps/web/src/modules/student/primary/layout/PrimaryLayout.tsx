import { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useSummary, useNotifications } from '@als/api-client';
import { useSession } from '@/app/session';
import { MobileHeader } from './MobileHeader';
import { Sidebar } from './Sidebar';
import { RightStatsPanel } from './RightStatsPanel';
import { AppModal } from './AppModal';
import { Toaster } from '../components/Toaster';
import { SvgDefs } from './SvgDefs';
import { Skeleton } from '../components/QueryState';
import { usePrefs, usePrefsSync } from '../state/usePrefs';
import { playSound } from '../fx/sound';
import { P } from '../paths';
import '../theme/fonts';
import '../theme/primary.css';
import '../theme/extras.css';
import '../theme/streak.css';

/** Puts the Primary theme class on <html> and <body> only while this portal is mounted. */
function useThemeClass() {
  useEffect(() => {
    document.documentElement.classList.add('theme-primary');
    document.body.classList.add('theme-primary');
    return () => {
      document.documentElement.classList.remove('theme-primary');
      document.body.classList.remove('theme-primary', 'drawer-open');
    };
  }, []);
}

export function PrimaryLayout() {
  useThemeClass();
  usePrefsSync();
  const me = useSession((s) => s.me)!;
  const { pathname } = useLocation();
  const isHome = pathname === P.home || pathname === `${P.home}/`;
  const summary = useSummary();
  const notifications = useNotifications();
  const unread = notifications.data ? notifications.data.filter((n) => !n.read).length : (summary.data?.unreadNotifications ?? 0);
  const [drawer, setDrawer] = useState(false);
  const [prefs, setPref] = usePrefs();

  useEffect(() => {
    document.body.classList.toggle('drawer-open', drawer);
  }, [drawer]);
  useEffect(() => {
    setDrawer(false);
    window.scrollTo({ top: 0 });
    document.querySelector('.main-dashboard-panel')?.scrollTo?.({ top: 0 });
  }, [pathname]);
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawer]);

  return (
    <>
      <a href="#main-content" className="als-skip-link">
        Skip to main content
      </a>
      <MobileHeader
        onOpenMenu={() => {
          playSound('pop');
          setDrawer(true);
        }}
        soundOn={prefs.sound}
        onToggleSound={() => {
          setPref({ sound: !prefs.sound });
          if (!prefs.sound) queueMicrotask(() => playSound('chime'));
        }}
        name={me.user.displayName}
        avatarUrl={me.user.avatarUrl}
        unread={unread}
      />
      <div className={`lms-screen-container dashboard-viewport${isHome ? '' : ' subview-active'}`}>
        <div className={`mobile-sidebar-backdrop${drawer ? ' active' : ''}`} id="mobileSidebarBackdrop" onClick={() => setDrawer(false)} />
        <Sidebar open={drawer} onClose={() => setDrawer(false)} name={me.user.displayName} avatarUrl={me.user.avatarUrl} />
        <main className="main-dashboard-panel" id="main-content" tabIndex={-1}>
          <SvgDefs />
          <Suspense fallback={<Skeleton rows={4} />}>
            <Outlet />
          </Suspense>
        </main>
        {isHome && <RightStatsPanel me={me} summary={summary.data} unread={unread} />}
      </div>
      <AppModal />
      <Toaster />
    </>
  );
}
