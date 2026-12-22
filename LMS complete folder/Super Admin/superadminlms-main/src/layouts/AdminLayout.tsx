import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Outlet, ScrollRestoration, useLocation } from 'react-router-dom';
import { useIsDesktop } from '@/hooks/useMediaQuery';
import { useUi } from '@/store/ui';
import { Header } from './Header';
import { MobileMenu, Sidebar } from './Sidebar';

/** Drawers and setting sections change the path but stay on the same page. */
function pageKey(pathname: string) {
  const [, module, sub] = pathname.split('/');
  if (module === 'settings' || (module === 'creators' && sub !== 'new')) return module;
  return pathname;
}

export function AdminLayout() {
  const { pathname } = useLocation();
  const desktop = useIsDesktop();
  const stored = useUi((s) => s.sidebarCollapsed);
  const collapsed = stored ?? !desktop;
  const [menuOpen, setMenuOpen] = useState(false);
  const main = useRef<HTMLElement>(null);
  const key = pageKey(pathname);
  const shown = useRef(key);

  useEffect(() => {
    if (shown.current === key) return;
    shown.current = key;
    main.current?.focus({ preventScroll: true });
  }, [key]);
  useEffect(() => setMenuOpen(false), [pathname]);

  return (
    <div className="flex min-h-dvh">
      <a
        href="#main"
        className="fixed left-3 top-3 z-[90] -translate-y-20 rounded-control bg-primary px-4 py-2 font-semibold text-white focus:translate-y-0"
      >
        Skip to content
      </a>
      <Sidebar collapsed={collapsed} />
      {menuOpen && <MobileMenu onClose={() => setMenuOpen(false)} />}
      <div className="flex min-w-0 flex-1 flex-col">
        <Header onOpenMenu={() => setMenuOpen(true)} />
        <main ref={main} id="main" tabIndex={-1} className="flex-1 px-4 py-5 outline-none md:px-7 md:py-6">
          <motion.div
            key={key}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            className="mx-auto max-w-content pb-8"
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
      <ScrollRestoration getKey={(location) => location.pathname} />
    </div>
  );
}
