import { ClipboardList, FileCheck2, FolderOpen, House, LibraryBig, LockKeyhole, LogOut, Menu, MessageCircleQuestion, UsersRound, Video, X, type LucideIcon } from 'lucide-react';
import { createContext, useContext, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Logo } from '../components/Art';
import { NotificationBell } from '../components/Notifications';
import { Loading, Wait } from '../components/ui';
import { ChangePassword } from '../pages/Auth';
import { useLoad, useSession } from '../state';
import { AssignmentMarking, AssignmentsTeach } from './Assignments';
import { AttemptMarking, ExamEditor, ExamResults, ExamsTeach } from './Exams';
import { LiveAttendance, LiveTeach } from './Live';
import { LumiTeach } from './Lumi';
import { MaterialsTeach } from './Materials';
import { QuestionEditor, QuestionsTeach } from './Questions';
import { StudentsTeach } from './Students';

export interface Teaching { class_id: string; subject_id: string; grade: number; section: string; code: string; subject: string }
export interface ChapterRef { id: string; subject_id: string; n: number; title: string }
interface Staff { teaching: Teaching[]; chapters: ChapterRef[]; counts: { submissions: number; review: number; materials: number; marking: number; lumi: number } }
const StaffCtx = createContext<(Staff & { reload: () => Promise<void> }) | null>(null);

/** What this teacher teaches. The server checks it again on every request. */
export function useStaff() {
  const s = useContext(StaffCtx)!;
  const subjects = [...new Map(s.teaching.map((t) => [t.subject_id, { id: t.subject_id, name: `Class ${t.grade} ${t.subject}`, grade: t.grade }])).values()];
  return { ...s, subjects, chaptersOf: (id: string) => s.chapters.filter((c) => c.subject_id === id), pairName: (t: Teaching) => `${t.grade}-${t.section}, ${t.subject}` };
}

const NAV: [string, string, LucideIcon][] = [
  ['/', 'Home', House], ['/teach/questions', 'Question Bank', LibraryBig], ['/teach/exams', 'Exams', FileCheck2], ['/teach/assignments', 'Assignments', ClipboardList],
  ['/teach/live', 'Live Classes', Video], ['/teach/materials', 'Materials', FolderOpen], ['/teach/lumi', 'Lumi Questions', MessageCircleQuestion], ['/teach/students', 'Students', UsersRound],
];

export default function TeachApp() {
  const { data, error, reload } = useLoad<Staff>('/teach/me');
  return (
    <Routes>
      <Route element={data ? <StaffCtx.Provider value={{ ...data, reload }}><TeachLayout /></StaffCtx.Provider> : error ? <div className="bare"><Wait error={error} retry={reload} /></div> : <Loading full />}>
        <Route index element={<TeachHome />} />
        <Route path="teach/questions" element={<QuestionsTeach />} />
        <Route path="teach/questions/:id" element={<QuestionEditor />} />
        <Route path="teach/exams" element={<ExamsTeach />} />
        <Route path="teach/exams/:id" element={<ExamEditor />} />
        <Route path="teach/exams/:id/marking" element={<ExamResults />} />
        <Route path="teach/attempts/:id" element={<AttemptMarking />} />
        <Route path="teach/assignments" element={<AssignmentsTeach />} />
        <Route path="teach/assignments/:id" element={<AssignmentMarking />} />
        <Route path="teach/live" element={<LiveTeach />} />
        <Route path="teach/live/:id" element={<LiveAttendance />} />
        <Route path="teach/materials" element={<MaterialsTeach />} />
        <Route path="teach/lumi" element={<LumiTeach />} />
        <Route path="teach/students" element={<StudentsTeach />} />
        <Route path="teach/account" element={<><h1>Account</h1><section className="card pad"><h2>Password</h2><ChangePassword first="Current password" done={() => {}} /></section></>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

function TeachLayout() {
  const { me, signOut, toast } = useSession();
  const { reload } = useStaff();
  const { pathname } = useLocation();
  const go = useNavigate();
  const [menu, setMenu] = useState(false);
  useEffect(() => { setMenu(false); window.scrollTo(0, 0); void reload(); }, [pathname, reload]);
  useEffect(() => {
    if (!menu) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [menu]);
  return (
    <div className="shell teach">
      <header className="top">
        <button className="menu-btn" onClick={() => setMenu(!menu)} aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu}>{menu ? <X /> : <Menu />}</button>
        <Link to="/" className="top-logo" aria-label="Home"><Logo /></Link>
        <div className="top-right"><NotificationBell settings={false} /><span className="me"><span><b>{me!.name}</b>Teacher</span></span></div>
      </header>
      <aside className={`side${menu ? ' open' : ''}`}><nav aria-label="Main">
        {NAV.map(([to, label, I]) => <NavLink key={to} to={to} end={to === '/'}><span className="nav-ico line" aria-hidden="true"><I size={26} /></span>{label}</NavLink>)}
        <NavLink to="/teach/account"><span className="nav-ico line" aria-hidden="true"><LockKeyhole size={26} /></span>Account</NavLink>
        <button className="side-out" onClick={() => { go('/'); void signOut(); }}><span className="nav-ico line" aria-hidden="true"><LogOut size={26} /></span>Log out</button>
      </nav></aside>
      {menu && <div className="scrim" onClick={() => setMenu(false)} />}
      <main className="main"><div className="page"><Outlet /></div></main>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function TeachHome() {
  const { me } = useSession();
  const s = useStaff();
  const c = s.counts;
  const items: [string, string, string, number, LucideIcon][] = [
    ['/teach/assignments', 'Assignments to mark', 'Submitted work waiting for marks', c.submissions, ClipboardList], ['/teach/exams', 'Exam papers to mark', 'Papers with written answers', c.marking, FileCheck2],
    ['/teach/questions?status=review', 'Questions to review', 'Written by other teachers', c.review, LibraryBig], ['/teach/materials', 'Materials to review', 'PDFs and videos from other teachers', c.materials, FolderOpen],
    ['/teach/lumi', 'Questions from students', 'Sent from Ask Lumi', c.lumi, MessageCircleQuestion],
  ];
  return (
    <>
      <h1>Welcome, {me!.name}</h1>
      <div className="rows">{items.map(([to, t, d, n, I]) => <Link key={to} className="row" to={to}><I size={34} className="violet" /><span className="row-t"><b>{t}</b>{d}</span><span className={`pill ${n ? 'amber' : 'green'}`}>{n || 'None'}</span></Link>)}</div>
      <section className="card pad"><h2>What you teach</h2><div className="chips">{s.teaching.map((t) => <span key={t.class_id + t.subject_id} className="pill violet-pill">{s.pairName(t)}</span>)}</div>{!s.teaching.length && <p>No classes are linked to your account yet. Ask the school office.</p>}</section>
    </>
  );
}

/** Turns a date into the text a date-and-time field needs. */
export const toField = (x: string | Date) => { const d = new Date(x); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); };
export const fromField = (x: string) => (x ? new Date(x).toISOString() : null);
