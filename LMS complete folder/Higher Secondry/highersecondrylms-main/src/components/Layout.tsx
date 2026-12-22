import { Award, Bell, BookOpen, BookOpenCheck, Bookmark, Bot, CalendarDays, ChevronDown, ClipboardList, Database, Flame, GraduationCap, Landmark, LayoutDashboard, Library, LifeBuoy, Menu, MessageCircleQuestion, MonitorPlay, Mountain, Search, Star, Target, Timer, TrendingUp, UserRound, UsersRound, X, type LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { CAREERS, EXAMS } from '../data/content';
import { STREAMS, SUBJECT_NAMES, type Cls, type Stream } from '../data/subjects';
import { BRAND, PROFILE } from '../data/lms';
import { fmtDate, today, useApp, useSession } from '../state';
import { AlsLogo, Avatar } from './ui';

/** Address, label and line icon. Grouped for the sidebar; every icon shares one colour and size. */
type Nav = [string, string, LucideIcon];
const GROUPS: [string, Nav[]][] = [
  ['Learn', [['/', 'Dashboard', LayoutDashboard], ['/learning', 'My Learning', BookOpen], ['/subjects', 'Subjects & Syllabus', GraduationCap], ['/materials', 'Study Materials', Library], ['/live', 'Live Classes', MonitorPlay], ['/bookmarks', 'My Bookmarks', Bookmark]]],
  ['Assess', [['/exams', 'Exam Centre', Timer], ['/practice', 'Practice & Tests', Target], ['/question-bank', 'Question Bank', Database], ['/assignments', 'Assignments', ClipboardList], ['/exam', 'Exam Prep & PYQs', BookOpenCheck], ['/analytics', 'Performance', TrendingUp]]],
  ['Support', [['/buddy', 'Ask Lumi (AI)', Bot], ['/mentor', 'Ask a Mentor', MessageCircleQuestion], ['/planner', 'Study Planner', CalendarDays], ['/motivation', 'Motivation Hub', Mountain], ['/career', 'Career & Colleges', Landmark]]],
  ['Account', [['/certificates', 'Certificates', Award], ['/parent', 'Parent Connect', UsersRound], ['/account', 'My Profile & Settings', UserRound], ['/help', 'Help & Support', LifeBuoy]]],
];
const NAV: Nav[] = GROUPS.flatMap(([, l]) => l);
/** Glossy blue tile: one treatment for every module, so the set reads as a family. */
const NavIcon = ({ icon: I }: { icon: LucideIcon }) => <span className="nav-ico" aria-hidden="true"><I size={17} strokeWidth={2.2} fill="currentColor" fillOpacity={0.18} /></span>;
const RESOURCES = [['Notes & Summary', 'notes'], ['Video Lectures', 'videos'], ['Mind Maps', 'mindmaps'], ['Revision Sheets', 'sheets'], ['Download Center', 'downloads']];
/** Pages that belong under a menu item but live at another address. */
const UNDER: Record<string, string> = { '/test': '/practice', '/pack': '/materials', '/verify': '/certificates', '/setup': '/subjects' };

function useOutside(ref: RefObject<HTMLElement | null>, close: () => void) {
  useEffect(() => {
    const down = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  });
}

function Drop({ label, className, children, aria }: { label: ReactNode; className: string; aria?: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOutside(ref, () => setOpen(false));
  return (
    <div className={`drop ${className}`} ref={ref}>
      <button aria-expanded={open} aria-label={aria} onClick={() => setOpen((o) => !o)}>{label}</button>
      {open && <div className="pop">{children(() => setOpen(false))}</div>}
    </div>
  );
}

const PLACEHOLDER = 'Search classes, subjects, chapters, notes...';
function SearchBox({ open, onClose }: { open: boolean; onClose: () => void }) {
  const app = useApp();
  const go = useNavigate();
  const [q, setQ] = useState('');
  const [show, setShow] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  useOutside(ref, () => setShow(false));
  useEffect(() => { if (open) field.current?.focus(); }, [open]);
  const index = useMemo(() => [
    ...NAV.map(([to, label]) => ({ label, sub: 'Page', to })),
    ...app.subjects.flatMap((s) => [
      { label: SUBJECT_NAMES[s], sub: 'Subject', to: `/subjects/${s}` },
      { label: `${SUBJECT_NAMES[s]} quiz`, sub: 'Quiz', to: `/test?kind=quiz&sid=${s}` },
      ...app.chapters(s).map((c, i) => ({ label: c, sub: `${SUBJECT_NAMES[s]} – Chapter ${i + 1}`, to: `/subjects/${s}/${i + 1}` })),
    ]),
    ...EXAMS.map((e) => ({ label: `${e.name} preparation`, sub: 'Exam', to: `/exam/${e.id}` })),
    ...CAREERS.map((c) => ({ label: `${c.name} ${c.note.replace(/[()]/g, '')}`, sub: 'Career', to: `/career/${c.id}` })),
    ...RESOURCES.map(([label, k]) => ({ label, sub: 'Study material', to: `/materials/${k}` })),
  ], [app]);
  const term = q.trim().toLowerCase();
  const hits = term ? index.filter((x) => `${x.label} ${x.sub}`.toLowerCase().includes(term)).slice(0, 8) : [];
  const close = () => { setQ(''); setShow(false); onClose(); };
  const pick = (to: string) => { close(); go(to); };
  return (
    <div className={`search${open ? ' open' : ''}`} ref={ref}>
      <Search size={19} />
      <input ref={field} value={q} placeholder={PLACEHOLDER} aria-label="Search classes, subjects, chapters and notes" onFocus={() => setShow(true)}
        onChange={(e) => { setQ(e.target.value); setShow(true); }} onKeyDown={(e) => { if (e.key === 'Enter' && hits[0]) pick(hits[0].to); if (e.key === 'Escape') close(); }} />
      {open && <button className="search-x" onClick={close} aria-label="Close search"><X size={20} /></button>}
      {show && term && (
        <div className="pop search-pop">
          {hits.map((h) => <button key={h.to + h.label} onClick={() => pick(h.to)}><b>{h.label}</b><span>{h.sub}</span></button>)}
          {!hits.length && <p>No results for “{q}”</p>}
        </div>
      )}
    </div>
  );
}

function Notices() {
  const app = useApp();
  const { patch } = useSession();
  const { prefs, week, readNotices } = app.data;
  const left = app.todayTasks.filter((t) => !t.done).length;
  const weak = [...app.subjects].sort((a, b) => app.coverage(a) - app.coverage(b))[0];
  const need = week.tests - app.weekTests;
  const list: { id: string; text: string; to: string }[] = [];
  if (prefs.plan && left) list.push({ id: `plan-${today()}-${left}`, text: `${left} task${left > 1 ? 's' : ''} left in today’s plan`, to: '/planner' });
  if (app.coverage(weak) < 65) list.push({ id: `weak-${weak}-${app.coverage(weak)}`, text: `${SUBJECT_NAMES[weak]} needs focus: ${app.coverage(weak)}% covered`, to: `/subjects/${weak}` });
  if (prefs.tests && need > 0) list.push({ id: `test-${today()}-${need}`, text: `${need} more test${need > 1 ? 's' : ''} to reach this week’s goal`, to: '/practice?tab=mock' });
  if (prefs.quotes) list.push({ id: `quote-${today()}`, text: 'Your daily motivation is ready', to: '/motivation' });
  const stored = app.data.notices.slice(0, 5);
  const count = list.filter((n) => !readNotices.includes(n.id)).length + app.unread;
  const fresh = count > 0;
  const mark = (ids: string[]) => patch((d) => ({ readNotices: [...new Set([...ids, ...d.readNotices])].slice(0, 60) }));
  return (
    <Drop className="bell" aria={fresh ? `Notifications, ${count} unread` : 'Notifications'} label={<><Bell size={23} />{fresh && <i>{count > 9 ? '9+' : count}</i>}</>}>
      {(close) => (
        <>
          <header><b>Notifications</b>{fresh && <button onClick={() => { mark(list.map((n) => n.id)); app.readNotice('all'); }}>Mark all read</button>}</header>
          {stored.map((n) => <Link key={n.id} to={n.to} className={n.read ? '' : 'new'} onClick={() => { app.readNotice([n.id]); close(); }}><b>{n.title}</b><small>{n.text} • {fmtDate(n.at)}</small></Link>)}
          {list.map((n) => <Link key={n.id} to={n.to} className={readNotices.includes(n.id) ? '' : 'new'} onClick={() => { mark([n.id]); close(); }}><b>Reminder</b><small>{n.text}</small></Link>)}
          {!list.length && !stored.length && <p>You are all caught up.</p>}
          <Link to="/notifications" className="pop-foot" onClick={close}>View all notifications</Link>
        </>
      )}
    </Drop>
  );
}

function LearningViewMenus() {
  const app = useApp();
  const { patch, setToast } = useSession();
  const set = (f: { cls?: Cls; stream?: Stream }, name: string, close: () => void) => { patch(() => f); setToast(`Now showing ${name}`); close(); };
  const label = (t: string) => <>{t} <ChevronDown size={17} /></>;
  return (
    <nav className="menus" aria-label="Quick menus">
      <Drop className="menu" label={label('Classes')}>{(c) => ([11, 12] as Cls[]).map((x) => <button key={x} className={app.cls === x ? 'on' : ''} onClick={() => set({ cls: x }, `Class ${x}`, c)}>Class {x}</button>)}</Drop>
      <Drop className="menu" label={label('Streams')}>{(c) => (Object.keys(STREAMS) as Stream[]).map((x) => <button key={x} className={app.stream === x ? 'on' : ''} onClick={() => set({ stream: x }, STREAMS[x].name, c)}>{STREAMS[x].name}</button>)}</Drop>
      <Drop className="menu" label={label('Exam Prep')}>{(c) => EXAMS.map((x) => <Link key={x.id} to={`/exam/${x.id}`} onClick={c}>{x.name} {x.note}</Link>)}</Drop>
      <Drop className="menu" label={label('Resources')}>{(c) => RESOURCES.map(([t, k]) => <Link key={k} to={`/materials/${k}`} onClick={c}>{t}</Link>)}</Drop>
    </nav>
  );
}

export function Layout() {
  const app = useApp();
  const { toast } = useSession();
  const { pathname } = useLocation();
  const go = useNavigate();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const home = pathname === '/';
  useEffect(() => { setMenu(false); setSearch(false); window.scrollTo(0, 0); }, [pathname]);
  // While the drawer is open: no page scroll behind it, and Escape or a resize closes it.
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(false);
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', key);
    window.addEventListener('resize', close);
    return () => { document.body.style.overflow = ''; document.removeEventListener('keydown', key); window.removeEventListener('resize', close); };
  }, [menu]);
  const root = `/${pathname.split('/')[1]}`;
  const active = UNDER[root] ?? root;
  const points = 240 + app.attempts.length * 10 + Object.keys(app.data.doneAt).length * 5;
  return (
    <div className={`shell${home ? ' home' : ''}`}>
      <header className="top">
        <button className="burger" onClick={() => setMenu((m) => !m)} aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu}>{menu ? <X /> : <Menu />}</button>
        <SearchBox open={search} onClose={() => setSearch(false)} />
        <div className="header-stats-group">
          <button className="stat-pill stat-pill-streak" type="button" onClick={() => go('/learning')} title="Open learning progress">
            <Flame size={20} fill="currentColor" fillOpacity={0.18} />
            <span>{app.streak} Day Streak</span>
          </button>
          <button className="stat-pill stat-pill-points" type="button" onClick={() => go('/analytics')} title="View earned points">
            <Star size={20} fill="currentColor" fillOpacity={0.18} />
            <span>{points} Points</span>
          </button>
          <Notices />
          <Drop className="profile-drop" aria="Student profile" label={<><Avatar size={38} /><span className="profile-meta"><b>{app.user.name}</b><small>Class {PROFILE.cls} • {STREAMS[PROFILE.stream].name}</small></span><ChevronDown className="profile-chevron" size={16} /></>}>
            {(close) => (
              <>
                <Link to="/account" onClick={close}>My Profile &amp; Settings</Link>
                <Link to="/certificates" onClick={close}>Certificates</Link>
                <Link to="/parent" onClick={close}>Parent Connect</Link>
              </>
            )}
          </Drop>
        </div>
        <button className="find" onClick={() => setSearch(true)} aria-label="Search"><Search size={24} /></button>
      </header>
      <aside className={`side${menu ? ' open' : ''}`}>
        <div className="side-brand">
          <AlsLogo size={58} />
          <span className="side-brand-text">
            <b>Athena Learning<br />Solutions</b>
            <strong>HIGHER SECONDARY • 11–12</strong>
          </span>
        </div>
        <nav aria-label="Main">
          {GROUPS.map(([g, items]) => (
            <div className="side-group" key={g}>
              <h3>{g}</h3>
              {items.map(([to, label, icon]) => <NavLink key={to} to={to} end className={active === to ? 'on' : ''} title={label}><NavIcon icon={icon} /><span>{label}</span></NavLink>)}
            </div>
          ))}
        </nav>
        <div className="side-view-options">
          <h3>Learning view</h3>
          <LearningViewMenus />
        </div>
        <p className="side-foot">© {new Date().getFullYear()} {BRAND.full}</p>
      </aside>
      {menu && <div className="scrim" onClick={() => setMenu(false)} />}
      <main className="main"><div className="page"><Outlet /></div></main>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
