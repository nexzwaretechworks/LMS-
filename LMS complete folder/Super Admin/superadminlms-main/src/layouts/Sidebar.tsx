import * as Dialog from '@radix-ui/react-dialog';
import { LogOut, Menu, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Tooltip } from '@/components/ui/tooltip';
import { NAV_ITEMS } from '@/config/navigation';
import { usePolicies } from '@/hooks/useSettings';
import { useAuth } from '@/store/auth';
import { useUi } from '@/store/ui';
import { cn } from '@/utils/cn';

const itemStyle =
  'touch flex h-10 w-full items-center gap-3 rounded-control px-3 font-medium text-[#DCE7F8] transition-colors duration-hover hover:bg-white/10 hover:text-white';

export function useLogout() {
  const signOut = useAuth((s) => s.signOut);
  const navigate = useNavigate();
  return () => {
    signOut();
    navigate('/login', { replace: true });
  };
}

function NavLinks({ collapsed = false }: { collapsed?: boolean }) {
  const { creatorLabel } = usePolicies();
  const { pathname } = useLocation();
  return (
    <ul className="space-y-1">
      {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
        const text = to === '/creators' ? `${creatorLabel}s` : label;
        const active = pathname === to || pathname.startsWith(`${to}/`);
        // The tooltip needs a plain class string, which NavLink's class function is not.
        const link = (
          <Link
            to={to}
            aria-label={collapsed ? text : undefined}
            aria-current={active ? 'page' : undefined}
            className={cn(
              itemStyle,
              collapsed && 'justify-center px-0',
              active && 'bg-white/[0.17] font-semibold text-white',
            )}
          >
            <Icon className="size-5 shrink-0" strokeWidth={1.8} aria-hidden />
            {!collapsed && <span className="truncate">{text}</span>}
          </Link>
        );
        return (
          <li key={to}>
            {collapsed ? (
              <Tooltip content={text} side="right">
                {link}
              </Tooltip>
            ) : (
              link
            )}
          </li>
        );
      })}
    </ul>
  );
}

function LogoutButton({ collapsed = false }: { collapsed?: boolean }) {
  const logout = useLogout();
  const button = (
    <button
      type="button"
      className={cn(itemStyle, collapsed && 'justify-center px-0')}
      aria-label={collapsed ? 'Logout' : undefined}
      onClick={logout}
    >
      <LogOut className="size-5 shrink-0" strokeWidth={1.8} aria-hidden />
      {!collapsed && 'Logout'}
    </button>
  );
  return collapsed ? (
    <Tooltip content="Logout" side="right">
      {button}
    </Tooltip>
  ) : (
    button
  );
}

export function Sidebar({ collapsed }: { collapsed: boolean }) {
  const setCollapsed = useUi((s) => s.setSidebarCollapsed);
  return (
    <aside
      className={cn(
        'on-navy sticky top-0 hidden h-dvh shrink-0 flex-col overflow-hidden bg-navy transition-[width] duration-sidebar md:flex',
        collapsed ? 'w-[68px]' : 'w-[248px]',
      )}
    >
      <div
        className={cn(
          'mx-3 flex items-center gap-2.5 border-b border-white/15 py-3',
          collapsed && 'flex-col gap-2 pb-3',
        )}
      >
        <img src="/brand/als-mark.png" alt="" className="size-10 shrink-0 rounded-control bg-white" />
        {!collapsed && (
          <p className="min-w-0 flex-1 whitespace-nowrap leading-tight text-white">
            <strong className="block font-heading text-lg font-semibold leading-tight">ALS</strong>
            <span className="text-xs text-[#DCE7F8]">Super Admin</span>
          </p>
        )}
        <button
          type="button"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          className="touch-sq flex size-9 items-center justify-center rounded-control border border-white/25 text-white hover:bg-white/10"
          onClick={() => setCollapsed(!collapsed)}
        >
          <Menu className="size-[18px]" aria-hidden />
        </button>
      </div>
      <nav
        aria-label="Main"
        className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-3 [scrollbar-width:thin]"
      >
        <NavLinks collapsed={collapsed} />
      </nav>
      <div className="mx-3 border-t border-white/15 py-3">
        <LogoutButton collapsed={collapsed} />
      </div>
    </aside>
  );
}

/** Slide-in menu for phones. */
export function MobileMenu({ onClose }: { onClose: () => void }) {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/45 duration-sidebar animate-in fade-in-0 md:hidden" />
        <Dialog.Content
          aria-describedby={undefined}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            document.getElementById('open-menu')?.focus();
          }}
          className="on-navy fixed inset-y-0 left-0 z-50 flex w-[min(300px,82vw)] flex-col bg-navy outline-none duration-sidebar animate-in slide-in-from-left md:hidden"
        >
          <div className="flex items-center justify-between px-4 py-3">
            <Dialog.Title className="text-lg text-white">ALS Super Admin</Dialog.Title>
            <Dialog.Close
              aria-label="Close menu"
              className="flex size-11 items-center justify-center rounded-control text-white"
            >
              <X className="size-5" aria-hidden />
            </Dialog.Close>
          </div>
          <nav aria-label="Main" className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
            <NavLinks />
            <div className="mt-1 border-t border-white/15 pt-1">
              <LogoutButton />
            </div>
          </nav>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
