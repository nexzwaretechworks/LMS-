import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ApiError, call, message, whenSignedOut } from './api';
import type { Chapter, Note, NoteType, Pref, Resource, StudentData, Subject, SubjectId } from './data/types';

/** new: never opened · current: started, not finished · completed: finished. */
export type ChapterStatus = 'completed' | 'current' | 'new';
export const PASS_MARK = 80;
export const REWARD = 100;
export interface Me { name: string; loginId: string; role: 'student' | 'teacher' | 'admin'; mustChange: boolean; wellbeingLead: boolean }
type Auth = { state: 'loading' } | { state: 'error'; text: string } | { state: 'out' } | { state: 'in'; me: Me };

const key = (s: string, n: number) => `${s}-${n}`;
const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const NO_CHAPTER: Chapter = { id: '', n: 0, title: '', last: null, theory: 0, video: 0, practice: 0, test: 0, best: null, solved: 0, total: 0, testId: null, pct: 0, completed: false, started: false, published: false };

function useStore() {
  const [auth, setAuth] = useState<Auth>({ state: 'loading' });
  const [data, setData] = useState<StudentData | null>(null);
  const [bell, setBell] = useState<{ unread: number; items: Note[] }>({ unread: 0, items: [] });
  const [toast, setToast] = useState<string | null>(null);
  const me = auth.state === 'in' ? auth.me : null;
  const ready = !!me && !me.mustChange;

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3800);
    return () => clearTimeout(t);
  }, [toast]);

  const leave = useCallback(() => { setData(null); setBell({ unread: 0, items: [] }); setAuth({ state: 'out' }); }, []);

  /** Only the newest reply is used, so a slow old one cannot undo a change. */
  const turn = useRef(0);
  const refresh = useCallback(async () => {
    const t = ++turn.current;
    const d = await call<StudentData>('GET', '/me');
    if (t === turn.current) setData(d);
  }, []);
  const newest = useRef('');
  const checkBell = useCallback(async () => {
    const b = await call<{ unread: number; items: Note[] }>('GET', '/notifications');
    setBell(b);
    const top = b.items[0]?.id ?? '';
    const changed = newest.current !== top;
    newest.current = top;
    return changed;
  }, []);

  const load = useCallback(async () => {
    try {
      const who = await call<Me>('GET', '/auth/me');
      if (!who.mustChange) await Promise.all([who.role === 'student' ? refresh() : null, checkBell()]);
      setAuth({ state: 'in', me: who });
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) leave();
      else setAuth({ state: 'error', text: message(e) });
    }
  }, [refresh, checkBell, leave]);

  useEffect(() => {
    whenSignedOut((code) => { if (code === 'signed_out') leave(); else void load(); });
    void load();
  }, [load, leave]);

  // Keeps open pages up to date: new notifications every 30 seconds, and everything after the student comes back to the tab.
  const student = me?.role === 'student';
  useEffect(() => {
    if (!ready) return;
    let last = Date.now();
    const quiet = () => { /* the next check will try again */ };
    const tick = (back: boolean) => {
      if (document.hidden) return;
      checkBell().then((changed) => {
        if (student && (changed || back || Date.now() - last > 120_000)) { last = Date.now(); return refresh(); }
      }).catch(quiet);
    };
    const id = setInterval(() => tick(false), 30_000);
    const seen = () => { if (Date.now() - last > 10_000) tick(true); };
    document.addEventListener('visibilitychange', seen);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', seen); };
  }, [ready, student, checkBell, refresh]);

  const signOut = useCallback(async () => {
    try { await call('POST', '/auth/logout'); leave(); } catch (e) { setToast(message(e)); }
  }, [leave]);
  const read = useCallback(async (ids?: string[]) => {
    setBell((b) => { const items = b.items.map((n) => (!ids || ids.includes(n.id) ? { ...n, read: true } : n)); return { items, unread: ids ? Math.max(0, b.unread - b.items.filter((n) => !n.read && ids.includes(n.id)).length) : 0 }; });
    await call('POST', '/notifications/read', ids ? { ids } : {}).catch(() => {});
  }, []);

  const api = useMemo(() => {
    if (!data) return null;
    const patch = (fn: (d: StudentData) => Partial<StudentData>) => setData((d) => (d ? { ...d, ...fn(d) } : d));
    /** Shows the change at once, saves it, and puts the truth back if saving fails. */
    const save = async (change: (d: StudentData) => Partial<StudentData>, send: () => Promise<unknown>) => {
      turn.current++;
      patch(change);
      try { await send(); return true; } catch (e) { setToast(message(e)); refresh().catch(() => {}); return false; }
    };
    const subject = (id: string): Subject | undefined => data.subjects.find((s) => s.id === id);
    const chapter = (s: SubjectId, n: number) => data.chapters[key(s, n)] ?? NO_CHAPTER;
    const status = (s: SubjectId, n: number): ChapterStatus => { const c = chapter(s, n); return c.completed ? 'completed' : c.started ? 'current' : 'new'; };
    const subjectPct = (s: SubjectId) => Math.floor(avg(subject(s)!.chapters.map((_, i) => chapter(s, i + 1).pct)) + 1e-6);
    const scores = (s?: SubjectId) => data.tests.filter((t) => !s || t.subject === s).map((t) => t.score);
    const mean = (a: number[]) => (a.length ? Math.round(avg(a)) : null);
    return {
      ...data, data, refresh, subject, chapter, status, subjectPct,
      lesson: (s: SubjectId, n: number) => data.lessons[key(s, n)],
      resource: (id: string) => data.resources.find((r) => r.id === id),
      chapterResources: (s: SubjectId, n: number) => data.resources.filter((r) => r.code === s && r.n === n),
      /** Where Continue should take the student: the last page they were on, else the chapter page. */
      resume: (s: SubjectId, n: number) => chapter(s, n).last ?? `/learning/${s}/${n}`,
      currentChapter: (s: SubjectId) => {
        const list = subject(s)!.chapters.map((_, i) => chapter(s, i + 1));
        return (list.find((c) => c.started) ?? list.find((c) => !c.completed && c.published) ?? list.find((c) => !c.completed))?.n ?? null;
      },
      /** Average test score. Null until there is one, so a new student does not see 0%. */
      subjectScore: (s: SubjectId) => mean(scores(s)),
      overallScore: mean(scores()),
      overallPct: Math.round(avg(data.subjects.map((s) => subjectPct(s.id)))),
      note: (s: SubjectId, n: number) => data.notes[key(s, n)] ?? '',
      saveNote: async (s: SubjectId, n: number, body: string) => {
        await call('PUT', '/notes', { subject: s, n, body }, body.length < 15_000);
        patch((d) => ({ notes: { ...d.notes, [key(s, n)]: body } }));
      },
      /** Remembers the page the student is on inside a chapter. */
      visitChapter: (s: SubjectId, n: number, path: string) => {
        if (chapter(s, n).last === path) return;
        patch((d) => ({ chapters: { ...d.chapters, [key(s, n)]: { ...chapter(s, n), last: path } } }));
        call('PUT', '/visits', { subject: s, n, path }).catch(() => {});
      },
      toggleBookmark: (r: Resource) => {
        const on = !r.saved;
        return save((d) => ({ resources: d.resources.map((x) => (x.id === r.id ? { ...x, saved: on ? new Date().toISOString() : null } : x)) }), () => call(on ? 'PUT' : 'DELETE', `/bookmarks/${r.id}`));
      },
      setProgress: (id: string, pct: number, position: number, completed: boolean) =>
        patch((d) => ({ resources: d.resources.map((x) => (x.id === id ? { ...x, pct, position, updated_at: new Date().toISOString(), completed_at: x.completed_at ?? (completed ? new Date().toISOString() : null) } : x)) })),
      setReminder: (id: string, on: boolean) => save((d) => ({ live: d.live.map((l) => (l.id === id ? { ...l, reminder: on } : l)) }), () => call('PUT', `/live/${id}/reminder`, { on })),
      setPref: (type: NoteType, p: Pref) => save((d) => ({ prefs: { ...d.prefs, [type]: p } }), () => call('PUT', '/notifications/prefs', { type, ...p })),
    };
  }, [data, refresh]);

  return { auth, me, api, bell, checkBell, read, reload: load, signOut, toast, setToast };
}

type Store = ReturnType<typeof useStore>;
export type Api = NonNullable<Store['api']>;
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  return <Ctx.Provider value={useStore()}>{children}</Ctx.Provider>;
}
export const useSession = () => useContext(Ctx)!;
/** Use inside signed-in student pages only. */
export const useApp = (): Api => useContext(Ctx)!.api!;

/** Loads something from the server for one page, with its loading and error states. */
export function useLoad<T>(url: string | null) {
  const [s, set] = useState<{ url: string | null; data?: T; error?: string }>({ url });
  const now = useRef(url);
  now.current = url;
  const reload = useCallback(async () => {
    if (!url) return;
    try { const data = await call<T>('GET', url); if (now.current === url) set({ url, data }); }
    catch (e) { if (now.current === url) set((o) => ({ url, data: o.url === url ? o.data : undefined, error: message(e) })); }
  }, [url]);
  useEffect(() => { void reload(); }, [reload]);
  return { data: s.url === url ? s.data : undefined, error: s.url === url ? s.error : undefined, reload };
}

/** Runs one action at a time, so a double press cannot send it twice. */
export function useAction() {
  const { setToast } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const run = async (fn: () => Promise<unknown>, done?: string) => {
    if (lock.current) return false;
    lock.current = true; setBusy(true); setError('');
    try { await fn(); if (done) setToast(done); return true; } catch (e) { setError(message(e)); return false; } finally { lock.current = false; setBusy(false); }
  };
  return { busy, error, setError, run };
}

// ---- Dates, shown in the student's own time zone ----
/** A plain date such as 2026-12-10 means that day here, not midnight in London. */
const d = (x: string | Date) => new Date(typeof x === 'string' && x.length === 10 ? `${x}T00:00` : x);
const days = (x: string | Date) => { const a = d(x), b = new Date(); a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0); return Math.round((a.getTime() - b.getTime()) / 86_400_000); };
export const shortDate = (x: string | Date) => d(x).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
export const fullDate = (x: string | Date) => d(x).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
export const longDate = (x: string | Date) => `${d(x).toLocaleDateString('en-GB', { weekday: 'short' })}, ${shortDate(x)}`;
export const timeText = (x: string | Date) => d(x).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
export const relDate = (x: string | Date) => { const n = days(x); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : longDate(x); };
export const when = (x: string | Date) => `${relDate(x)}, ${timeText(x)}`;
