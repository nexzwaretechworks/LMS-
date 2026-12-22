/**
 * The app's own data, kept in this browser. There is no server: every table the pages need lives here
 * and is saved to localStorage after each change. Uploaded files are kept in IndexedDB, which can hold
 * larger files than localStorage.
 */
import type { LessonContent, NoteType, QType } from '../data/types';

export type Role = 'student' | 'teacher' | 'admin';
export type Status = 'draft' | 'review' | 'approved' | 'withdrawn';
export type Range = [number, number];
export type Value = number | string | number[] | null;

export interface QBody { text: string; options?: string[]; answer?: number | number[]; tolerance?: number; why?: string; guide?: string }
export interface Source { label: string; to: string }
export type Outcome = 'answered' | 'lessons' | 'no_source' | 'off_topic' | 'unsafe' | 'wellbeing';

export interface ClassRow { id: string; grade: number; section: string }
export interface UserRow {
  id: string; login_id: string; email: string | null; name: string; role: Role; class_id: string | null; roll_no: string | null;
  avatar: 'kavin' | 'meera'; guardian: string; phone: string; password: string; must_change: boolean; active: boolean; wellbeing_lead: boolean;
}
export interface SessionRow { token: string; user_id: string; user_agent: string; created_at: string; last_seen: string }
export interface SubjectRow { id: string; grade: number; code: string; name: string; short: string; note: string | null; position: number }
export interface ChapterRow { id: string; subject_id: string; n: number; title: string }
export interface TeachingRow { teacher_id: string; class_id: string; subject_id: string }
export interface FileRow { id: string; owner_id: string; purpose: 'submission' | 'resource'; name: string; mime: string; size: number; scan: 'clean' | 'not_scanned'; created_at: string; builtin?: string }
export interface ResourceRow {
  id: string; chapter_id: string; kind: 'lesson' | 'video' | 'pdf'; title: string; content: Partial<LessonContent> & { pages?: string[] };
  file_id: string | null; units: number; status: Status; position: number; created_by: string | null; reviewed_by: string | null; created_at: string;
}
export interface ProgressRow { user_id: string; resource_id: string; seen: Range[]; position: number; pct: number; completed_at: string | null; updated_at: string }
export interface VisitRow { user_id: string; chapter_id: string; path: string; at: string }
export interface CompletionRow { user_id: string; chapter_id: string; at: string }
export interface PointsRow { user_id: string; key: string; points: number; at: string }
export interface ActivityRow { id: string; user_id: string; kind: string; title: string; place: string; result: string; key: string; day: string; at: string }
export interface BookmarkRow { user_id: string; resource_id: string; at: string }
export interface NoteRow { user_id: string; chapter_id: string; body: string; updated_at: string }
export interface QuestionRow {
  id: string; chapter_id: string; type: QType; category: string; difficulty: 'easy' | 'medium' | 'hard'; marks: number; body: QBody;
  use_in: 'practice' | 'exam' | 'both'; core_position: number | null; status: Status; review_note: string | null; version: number;
  created_by: string | null; reviewed_by: string | null; created_at: string; updated_at: string;
}
export interface SolvedRow { user_id: string; question_id: string; at: string }
export interface PracticeSetRow { id: string; user_id: string; chapter_id: string | null; subject_id: string; question_ids: string[]; answers: Record<string, boolean>; created_at: string; finished_at: string | null }
export interface ExamRow {
  id: string; kind: 'chapter_test' | 'exam'; title: string; subject_id: string; chapter_id: string | null; instructions: string;
  opens_at: string | null; closes_at: string | null; minutes: number; attempts_allowed: number; pass_mark: number; shuffle: boolean;
  release: 'auto' | 'manual'; released_at: string | null; certificate: boolean; status: 'draft' | 'published' | 'withdrawn';
  classes: string[]; created_by: string | null; created_at: string;
}
export interface ExamQuestionRow { id: string; exam_id: string; question_id: string; position: number; marks: number; type: QType | null; body: QBody | null }
export interface AttemptRow {
  id: string; exam_id: string; user_id: string; n: number; question_order: { q: string; o: number[] }[]; started_at: string; deadline: string;
  status: 'in_progress' | 'marking' | 'marked'; submitted_at: string | null; submitted_by: 'student' | 'timer' | null; score: number | null; max_score: number; recheck_note: string | null;
}
export interface AnswerRow { attempt_id: string; exam_question_id: string; value: Value; flagged: boolean; seq: number; saved_at: string; marks: number | null; feedback: string | null; marked_by: string | null }
export interface AssignmentRow {
  id: string; class_id: string; subject_id: string; title: string; icon: 'sheet' | 'clipboard' | 'essay' | 'map'; brief: string[];
  marks: number; due_at: string; created_by: string | null; created_at: string;
}
export interface SubmissionRow {
  id: string; assignment_id: string; user_id: string; body: string; status: 'draft' | 'submitted' | 'returned' | 'graded'; updated_at: string;
  submitted_at: string | null; late: boolean; marks: number | null; feedback: string | null; marked_by: string | null; marked_at: string | null; files: string[];
}
export interface LiveRow {
  id: string; class_id: string; subject_id: string; teacher_id: string; title: string; topic: string; starts_at: string; ends_at: string; join_url: string;
  status: 'scheduled' | 'live' | 'ended' | 'cancelled'; started_at: string | null; ended_at: string | null; recording_url: string | null; created_at: string;
}
export interface ReminderRow { user_id: string; session_id: string }
export interface AttendanceRow { session_id: string; user_id: string; first_joined: string | null; last_joined: string | null; joins: number; teacher_mark: 'present' | 'late' | 'absent' | null; marked_by: string | null }
export interface NotificationRow { id: string; user_id: string; type: NoteType; title: string; body: string; link: string; key: string; in_app: boolean; created_at: string; read_at: string | null }
export interface PrefRow { user_id: string; type: NoteType; in_app: boolean; email: boolean }
export interface LumiMessageRow {
  id: string; user_id: string; role: 'me' | 'buddy'; body: string; input: 'text' | 'voice' | 'picture'; outcome: Outcome | null;
  sources: Source[]; feedback: 'helpful' | 'wrong' | null; cleared: boolean; created_at: string;
}
export interface LumiQuestionRow {
  id: string; user_id: string; subject_id: string | null; kind: 'help' | 'report' | 'wellbeing'; question: string; lumi_answer: string;
  reply: string | null; replied_by: string | null; created_at: string; replied_at: string | null;
}
export interface CertificateRow {
  id: string; public_id: string; user_id: string; key: string; holder: string; title: string; issued_on: string;
  issued_by: string | null; revoked_at: string | null; revoke_reason: string | null;
}

export interface Db {
  version: number;
  school: { name: string; settings: { lumiDailyLimit: number | null; lumiRetentionDays: number | null; liveLateMinutes: number; liveReminderMinutes: number } };
  /** The student whose dashboard opens without a login, as the original app did. */
  openStudent: string | null;
  session: string | null;
  lastJobs: number;
  classes: ClassRow[]; users: UserRow[]; sessions: SessionRow[]; subjects: SubjectRow[]; chapters: ChapterRow[]; teaching: TeachingRow[];
  files: FileRow[]; resources: ResourceRow[]; progress: ProgressRow[]; visits: VisitRow[]; completions: CompletionRow[]; points: PointsRow[];
  activity: ActivityRow[]; bookmarks: BookmarkRow[]; notes: NoteRow[]; questions: QuestionRow[]; solved: SolvedRow[]; practiceSets: PracticeSetRow[];
  exams: ExamRow[]; examQuestions: ExamQuestionRow[]; attempts: AttemptRow[]; answers: AnswerRow[];
  assignments: AssignmentRow[]; submissions: SubmissionRow[]; live: LiveRow[]; reminders: ReminderRow[]; attendance: AttendanceRow[];
  notifications: NotificationRow[]; prefs: PrefRow[]; lumiMessages: LumiMessageRow[]; lumiQuestions: LumiQuestionRow[]; certificates: CertificateRow[];
}

/** Raise this when the shape of Db changes, so old saved data is replaced by a fresh sample school. */
export const DB_VERSION = 1;
const KEY = 'als-lms-data';

// ---- Small helpers used everywhere ----

export function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
export const iso = (ms: number = Date.now()) => new Date(ms).toISOString();
export const ms = (s: string) => new Date(s).getTime();
/** A calendar date in this browser's time zone, such as 2026-12-19. */
export const localDay = (t: number | string = Date.now()) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// ---- Saving ----

export function loadDb(): Db | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const db = JSON.parse(raw) as Db;
    return db.version === DB_VERSION ? db : null;
  } catch { return null; }
}
let warned = false;
export function saveDb(db: Db) {
  try { localStorage.setItem(KEY, JSON.stringify(db)); }
  catch (e) { if (!warned) { warned = true; console.warn('The app could not save to this browser’s storage. Changes stay until the page is closed.', e); } }
}
export const clearDb = () => { try { localStorage.removeItem(KEY); } catch { /* nothing saved */ } };
export const STORAGE_KEY = KEY;

// ---- Files ----

const urls = new Map<string, string>();
const IDB = 'als-lms-files';

function openFiles(): Promise<IDBDatabase | null> {
  return new Promise((ok) => {
    try {
      const r = indexedDB.open(IDB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('files');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ok(null);
    } catch { ok(null); }
  });
}
let files: Promise<IDBDatabase | null> | null = null;
const fileDb = () => (files ??= openFiles());

/** Loads every saved file once, so a page can show it at once by its id. */
export async function loadFiles(ids: string[]) {
  const idb = await fileDb();
  if (!idb) return;
  await Promise.all(ids.filter((id) => !urls.has(id)).map((id) => new Promise<void>((done) => {
    const r = idb.transaction('files').objectStore('files').get(id);
    r.onsuccess = () => { if (r.result instanceof Blob) urls.set(id, URL.createObjectURL(r.result)); done(); };
    r.onerror = () => done();
  })));
}
export async function putFile(id: string, blob: Blob) {
  urls.set(id, URL.createObjectURL(blob));
  const idb = await fileDb();
  if (!idb) return;
  await new Promise<void>((done) => {
    const t = idb.transaction('files', 'readwrite');
    t.objectStore('files').put(blob, id);
    t.oncomplete = () => done();
    t.onerror = () => done();
  });
}
export async function dropFile(id: string) {
  const u = urls.get(id);
  if (u) URL.revokeObjectURL(u);
  urls.delete(id);
  const idb = await fileDb();
  if (!idb) return;
  idb.transaction('files', 'readwrite').objectStore('files').delete(id);
}
/** Files made by the app itself, such as the sample chapter notes, are kept only in memory. */
export const keepBuiltinFile = (id: string, blob: Blob) => { if (!urls.has(id)) urls.set(id, URL.createObjectURL(blob)); };
export const fileAddress = (id: string) => urls.get(id) ?? '';
export async function clearFiles() {
  for (const u of urls.values()) URL.revokeObjectURL(u);
  urls.clear();
  const idb = await fileDb();
  if (idb) idb.transaction('files', 'readwrite').objectStore('files').clear();
}
