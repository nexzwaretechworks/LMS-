import * as Menu from '@radix-ui/react-dropdown-menu';
import * as Popover from '@radix-ui/react-popover';
import { Bell, Menu as MenuIcon, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Avatar } from '@/components/common/display';
import { Chip } from '@/components/common/StatusChip';
import { Modal } from '@/components/ui/dialog';
import { useIsPhone } from '@/hooks/useMediaQuery';
import { useMutation } from '@/hooks/useMutation';
import { useQuery } from '@/hooks/useQuery';
import { listAlerts, markAlertsRead } from '@/modules/notifications/service';
import { useAuth } from '@/store/auth';
import { useUi } from '@/store/ui';
import { cn } from '@/utils/cn';
import { relativeTime } from '@/utils/dates';
import { initials } from '@/utils/format';
import { GlobalSearch } from './GlobalSearch';
import { useLogout } from './Sidebar';

export function Breadcrumbs({ className }: { className?: string }) {
  const crumbs = useUi((s) => s.crumbs);
  return (
    <nav aria-label="Breadcrumb" className={cn('min-w-0', className)}>
      <ol className="flex min-w-0 items-center gap-1.5">
        <li className="shrink-0">
          <Link to="/dashboard" className="text-muted hover:text-primary hover:underline">
            Home
          </Link>
        </li>
        {crumbs.map((c, i) => (
          <li key={`${c.label}${i}`} className="flex min-w-0 items-center gap-1.5">
            <span className="text-muted/70" aria-hidden>
              /
            </span>
            {c.to ? (
              <Link to={c.to} className="truncate text-muted hover:text-primary hover:underline">
                {c.label}
              </Link>
            ) : (
              <span aria-current="page" className="truncate font-semibold">
                {c.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

function Notifications({ navy }: { navy?: boolean }) {
  const { data: alerts = [] } = useQuery('alerts', listAlerts);
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const markRead = useMutation(markAlertsRead);
  const unread = alerts.filter((a) => !a.read).length;
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        aria-label={`Notifications, ${unread} unread`}
        className={cn(
          'touch-sq relative flex size-10 shrink-0 items-center justify-center rounded-control border transition-colors duration-hover',
          navy ? 'border-white/25 text-white hover:bg-white/10' : 'border-line bg-surface hover:bg-info-soft',
        )}
      >
        <Bell className="size-[18px]" strokeWidth={1.8} aria-hidden />
        {unread > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-error px-1 text-[11px] font-semibold text-white">
            {unread}
          </span>
        )}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          aria-label="Notifications"
          className="z-40 w-[min(360px,calc(100vw-24px))] rounded-card border border-line bg-surface shadow-pop outline-none duration-hover animate-in fade-in-0"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <h2 className="text-base">Notifications</h2>
            {unread > 0 && (
              <button
                type="button"
                className="touch font-semibold text-primary hover:underline disabled:opacity-50"
                disabled={markRead.pending}
                onClick={() => markRead.run()}
              >
                Mark all read
              </button>
            )}
          </div>
          <ul className="max-h-[360px] overflow-y-auto p-1.5">
            {alerts.length === 0 && (
              <li className="px-3 py-6 text-center text-muted">No notifications yet.</li>
            )}
            {alerts.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  className="flex w-full gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-info-soft"
                  onClick={() => {
                    if (!a.read) void markRead.run(a.id);
                    setOpen(false);
                    navigate(a.to);
                  }}
                >
                  <span
                    className={cn(
                      'mt-1.5 size-2 shrink-0 rounded-full',
                      a.read ? 'bg-transparent' : 'bg-primary',
                    )}
                    aria-hidden
                  />
                  <span className="min-w-0">
                    <span className={cn('block', !a.read && 'font-semibold')}>
                      {!a.read && <span className="sr-only">Unread: </span>}
                      {a.title}
                    </span>
                    <span className="block text-xs text-muted">
                      {a.detail} · {relativeTime(a.at)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Link
            to="/notifications?tab=alerts"
            className="touch block border-t border-line px-4 py-2.5 text-center font-semibold text-primary hover:underline"
            onClick={() => setOpen(false)}
          >
            View all alerts
          </Link>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function ProfileMenu({ compact }: { compact?: boolean }) {
  const user = useAuth((s) => s.session?.user);
  const navigate = useNavigate();
  const logout = useLogout();
  if (!user) return null;
  const item =
    'cursor-pointer rounded-lg px-3 py-2 outline-none data-[highlighted]:bg-info-soft [@media(pointer:coarse)]:py-3';
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        aria-label={compact ? `${initials(user.name)}, account menu for ${user.name}` : undefined}
        className={cn(
          'touch-sq flex h-10 shrink-0 items-center justify-center gap-2 rounded-control text-left',
          !compact &&
            'border border-line bg-surface pl-1 pr-2.5 transition-colors duration-hover hover:bg-info-soft',
        )}
      >
        {compact ? (
          <span className="flex size-9 items-center justify-center rounded-control bg-white font-heading text-xs font-semibold text-navy">
            {initials(user.name)}
          </span>
        ) : (
          <>
            <Avatar name={user.name} size={32} solid />
            <span className="leading-tight">
              <span className="block text-[13px] font-semibold text-ink">{user.name}</span>
              <span className="block text-[11px] text-muted">{user.id}</span>
              <span className="sr-only">Account menu</span>
            </span>
          </>
        )}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          className="z-40 w-56 rounded-control border border-line bg-surface p-1 shadow-pop duration-hover animate-in fade-in-0"
        >
          <Menu.Item className={item} onSelect={() => navigate('/settings/profile')}>
            My profile
          </Menu.Item>
          <Menu.Item className={item} onSelect={() => navigate('/settings/security')}>
            Security and password
          </Menu.Item>
          <Menu.Separator className="my-1 h-px bg-line" />
          <Menu.Item className={cn(item, 'text-error')} onSelect={logout}>
            Logout
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

export function Header({ onOpenMenu }: { onOpenMenu: () => void }) {
  const phone = useIsPhone();
  const title = useUi((s) => s.title);
  const crumbs = useUi((s) => s.crumbs);
  const [searching, setSearching] = useState(false);

  if (phone) {
    return (
      <>
        <header className="on-navy sticky top-0 z-30 flex h-16 items-center gap-2 bg-navy px-3 text-white">
          <button
            id="open-menu"
            type="button"
            aria-label="Open menu"
            className="flex size-11 shrink-0 items-center justify-center rounded-control border border-white/25"
            onClick={onOpenMenu}
          >
            <MenuIcon className="size-5" aria-hidden />
          </button>
          <div className="min-w-0 flex-1 px-1 leading-tight">
            <p className="truncate font-heading text-base font-semibold">{title}</p>
            <p className="text-[11px] font-semibold text-[#FFD98A]">Demo data</p>
          </div>
          <button
            type="button"
            aria-label="Search"
            className="flex size-11 shrink-0 items-center justify-center rounded-control"
            onClick={() => setSearching(true)}
          >
            <Search className="size-5" aria-hidden />
          </button>
          <Notifications navy />
          <ProfileMenu compact />
        </header>
        {crumbs.length > 1 && <Breadcrumbs className="px-4 pt-3 text-[13px]" />}
        {searching && (
          <Modal title="Search" closable onClose={() => setSearching(false)}>
            <GlobalSearch inline onDone={() => setSearching(false)} />
          </Modal>
        )}
      </>
    );
  }

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 items-center gap-5 border-b border-line bg-surface px-7">
        <Breadcrumbs className="hidden flex-1 lg:block" />
        <GlobalSearch />
        <Chip tone="warning" className="ml-auto shrink-0 lg:ml-0">
          Demo data
        </Chip>
        <Notifications />
        <ProfileMenu />
      </header>
      {/* Tablets have no room for the breadcrumb beside the search box. */}
      <Breadcrumbs className="px-7 pt-4 lg:hidden" />
    </>
  );
}
