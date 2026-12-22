// ALS Middle School LMS – Service layer (Phase 1 frontend demonstration)
// ---------------------------------------------------------------------------
// Every service below has the shape the real backend integration will need,
// but runs entirely in the browser on demo data + localStorage.
//
//   connected: false  -> no backend is wired. Nothing is sent anywhere.
//
// To integrate later, replace the body of each method with a call to the
// approved ALS API. Keep the method names and return shapes so the screens
// do not change. NO real endpoints are defined here on purpose.
// ---------------------------------------------------------------------------

import {
  ALS_DEMO_META, ALS_STUDENT_ACCOUNTS, ALS_PARENT_ACCOUNTS, ALS_COURSE_NOTES, ALS_QUESTION_BANK,
  ALS_EXAMS, ALS_EXAM_HISTORY_SEED, ALS_ANNOUNCEMENTS, ALS_NOTIFICATION_SEED, ALS_NOTIFICATION_CATEGORIES,
  ALS_LIVE_ATTENDANCE, ALS_APPROVED_RECORDINGS, ALS_CERTIFICATE_REGISTRY
} from '../data/alsDemoData';
import type {
  Dict, Integration, KeyValueStore, StudentAccount, LmsData, ResourceType, ResourceTypeInfo, LearningResource,
  ResourceRecord, ProgressStatus, Subject, Chapter, ServiceResult, PracticeAnswers, ChapterSummary, SubjectSummary,
  OverallSummary, ChapterSummaryWithChapter, Bookmark, QuestionFilter, Exam, PaperSection, ExamQuestion, BankQuestion,
  ExamAttempt, ExamAnswer, ExamStatus, ExamResult, ExamResultSection, ExamSubmitResult, ExamHistoryEntry, NotificationPrefs,
  NotificationState, NotificationChannel, NotificationInput, AlsNotification, SafetyRule, SafetyVerdict, LumiUsage,
  LumiContext, LumiQuestion, LumiHit, LumiAnswer, LumiChatEntry, SafetyCategory, ChildSummary, ParentExamResult,
  AuthorisationError, CertificateRecord, CertVerifyResult, AttendanceSummary, AttendanceRecord, ApprovedRecording,
  ParentAccount, Announcement, DemoMeta, BankQuizQuestion, NotificationCategory
} from '../types/models';
import { AlsEvent } from '../types/models';

// Backend dependency register (documented honestly; all pending)
export const ALS_INTEGRATIONS: Dict<Integration> = {
  identity: { connected: false, purpose: "Student identity, tenant isolation, real login" },
  progressEvents: { connected: false, purpose: "Server-side learning progress events" },
  examDelivery: { connected: false, purpose: "Secure exam delivery, server-side scoring, proctoring rules" },
  questionBank: { connected: false, purpose: "Approved teacher question bank" },
  ai: { connected: false, purpose: "AI answers, RAG over approved content, safety controls" },
  speech: { connected: false, purpose: "Speech-to-text for voice questions" },
  imageUnderstanding: { connected: false, purpose: "Reading questions from photos" },
  parentAuth: { connected: false, purpose: "Parent-linked authorisation" },
  notifications: { connected: false, purpose: "Push / email / SMS delivery" },
  liveProvider: { connected: false, purpose: "Live-class provider, meeting links, attendance feed" },
  certificates: { connected: false, purpose: "Authoritative certificate validation" },
  contentStorage: { connected: false, purpose: "Secure content storage and delivery" }
};

// ---------------------------------------------------------------------------
// Tiny event bus so the shell (header badge etc.) can react to changes
// ---------------------------------------------------------------------------
type AlsListener = (data?: unknown) => void;
const alsListeners: Dict<AlsListener[]> = {};
export const ALS_EVENTS = {
  on(name: AlsEvent, fn: AlsListener): void { (alsListeners[name] = alsListeners[name] || []).push(fn); },
  emit(name: AlsEvent, data?: unknown): void { (alsListeners[name] || []).forEach(fn => { try { fn(data); } catch (e) { console.error(e); } }); }
};

// ---------------------------------------------------------------------------
// Per-student storage (localStorage, namespaced by account id)
// ---------------------------------------------------------------------------
const alsMemoryStore: Dict<string> = {};
function alsLs(): KeyValueStore {
  try {
    const t = "__als_probe__";
    window.localStorage.setItem(t, "1");
    window.localStorage.removeItem(t);
    return window.localStorage;
  } catch (e) {
    return {
      getItem: k => (k in alsMemoryStore ? alsMemoryStore[k] : null),
      setItem: (k, v) => { alsMemoryStore[k] = String(v); },
      removeItem: k => { delete alsMemoryStore[k]; }
    };
  }
}

export const ALS_STORE = {
  prefix: "als.v1",
  currentStudentId(): string {
    const id = alsLs().getItem(this.prefix + ".currentStudent");
    return id !== null && ALS_STUDENT_ACCOUNTS.some(a => a.id === id) ? id : ALS_STUDENT_ACCOUNTS[0].id;
  },
  setCurrentStudent(id: string): boolean {
    if (!ALS_STUDENT_ACCOUNTS.some(a => a.id === id)) return false;
    alsLs().setItem(this.prefix + ".currentStudent", id);
    return true;
  },
  key(name: string, studentId?: string): string { return `${this.prefix}.${studentId || this.currentStudentId()}.${name}`; },
  get<T>(name: string, fallback: T, studentId?: string): T {
    try {
      const raw = alsLs().getItem(this.key(name, studentId));
      return raw == null ? fallback : (JSON.parse(raw) as T);
    } catch (e) { return fallback; }
  },
  set<T>(name: string, value: T, studentId?: string): T {
    alsLs().setItem(this.key(name, studentId), JSON.stringify(value));
    return value;
  },
  remove(name: string, studentId?: string): void { alsLs().removeItem(this.key(name, studentId)); },
  getGlobal<T>(name: string, fallback: T): T {
    try { const raw = alsLs().getItem(`${this.prefix}.${name}`); return raw == null ? fallback : (JSON.parse(raw) as T); } catch (e) { return fallback; }
  },
  setGlobal<T>(name: string, value: T): T { alsLs().setItem(`${this.prefix}.${name}`, JSON.stringify(value)); return value; }
};

// ---------------------------------------------------------------------------
// Accounts (demo identity – NOT authentication)
// ---------------------------------------------------------------------------
export const ALS_ACCOUNTS = {
  connected: false,
  students: ALS_STUDENT_ACCOUNTS,
  parents: ALS_PARENT_ACCOUNTS,
  current(): StudentAccount | undefined { return ALS_STUDENT_ACCOUNTS.find(a => a.id === ALS_STORE.currentStudentId()); },
  avatarFor(acc: StudentAccount): string {
    if (acc.avatarUrl) return acc.avatarUrl;
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='32' fill='#1265B5'/><text x='32' y='40' font-family='Arial' font-size='24' font-weight='700' fill='#fff' text-anchor='middle'>${acc.initials}</text></svg>`;
    return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
  },
  applyToState(state: Pick<LmsData, "student"> | null | undefined): StudentAccount | undefined {
    const acc = this.current();
    if (!acc || !state || !state.student) return acc;
    state.student.accountId = acc.id;
    state.student.name = acc.name;
    state.student.grade = acc.grade;
    state.student.section = acc.section;
    state.student.rollNo = acc.rollNo;
    state.student.classLevel = acc.classLevel;
    state.student.avatarUrl = this.avatarFor(acc);
    return acc;
  }
};

// ---------------------------------------------------------------------------
// Resource-level completion tracking
// Rules (a resource is NEVER completed just by opening it):
//   video     -> completed when >= 90% of the video has actually been played
//   pdf       -> completed when the last page has been reached
//   lesson    -> completed when every key-concept card has been viewed, then confirmed
//   practice  -> attempted when one question is answered; completed when all are submitted
//   worksheet -> completed when a file has been attached and submitted
// ---------------------------------------------------------------------------
const ALS_RESOURCE_TYPES: Record<ResourceType, ResourceTypeInfo> = {
  video: { label: "Video lesson", short: "Video", rule: "Watch at least 90% of the video" },
  pdf: { label: "Chapter notes (PDF)", short: "PDF", rule: "Read to the last page" },
  lesson: { label: "Key concepts lesson", short: "Lesson", rule: "View every concept card" },
  practice: { label: "Practice activity", short: "Practice", rule: "Answer and submit all questions" },
  worksheet: { label: "Worksheet", short: "Worksheet", rule: "Attach and submit your work" }
};

export const ALS_RESOURCES = {
  TYPES: ALS_RESOURCE_TYPES,
  ORDER: ["video", "pdf", "lesson", "practice", "worksheet"] as ResourceType[],

  idFor(subjectId: string, chapterNumber: number, type: ResourceType): string { return `${subjectId}.ch${chapterNumber}.${type}`; },

  listForChapter(subject: Pick<Subject, "id" | "title">, chapter: Pick<Chapter, "id" | "number" | "title">): LearningResource[] {
    const pages = 6 + ((chapter.number * 3) % 7);
    const conceptCount = 4 + (chapter.number % 2);
    return this.ORDER.map(type => ({
      id: this.idFor(subject.id, chapter.number, type),
      type,
      typeLabel: ALS_RESOURCE_TYPES[type].label,
      rule: ALS_RESOURCE_TYPES[type].rule,
      title: type === "video" ? `${chapter.title} – Video lesson`
        : type === "pdf" ? `${chapter.title} – Chapter notes`
        : type === "lesson" ? `${chapter.title} – Key concepts`
        : type === "practice" ? `${chapter.title} – Practice activity`
        : `${chapter.title} – Worksheet`,
      subjectId: subject.id,
      subjectTitle: subject.title,
      chapterId: chapter.id,
      chapterNumber: chapter.number,
      chapterTitle: chapter.title,
      pages: type === "pdf" ? pages : undefined,
      concepts: type === "lesson" ? conceptCount : undefined,
      questions: type === "practice" ? 3 : undefined,
      durationSec: type === "video" ? 875 : undefined
    }));
  },

  seed(resource: LearningResource, chapterStatus?: ProgressStatus | string): ResourceRecord {
    if (chapterStatus === "completed") return { status: "completed", progress: 100, seeded: true };
    if (chapterStatus === "in-progress") {
      if (resource.type === "video") return { status: "completed", progress: 100, watchedSec: 875, seeded: true };
      if (resource.type === "pdf") { const p = Math.max(1, Math.round((resource.pages || 10) * 0.6)); return { status: "in-progress", progress: Math.round(p / (resource.pages || 10) * 100), page: p, maxPage: p, seeded: true }; }
      if (resource.type === "lesson") return { status: "in-progress", progress: 40, viewed: [0, 1], seeded: true };
    }
    return { status: "not-started", progress: 0, seeded: true };
  },

  _all(studentId?: string): Dict<ResourceRecord> { return ALS_STORE.get<Dict<ResourceRecord>>("resources", {}, studentId); },
  _save(map: Dict<ResourceRecord>, studentId?: string): void { ALS_STORE.set("resources", map, studentId); ALS_EVENTS.emit(AlsEvent.ResourcesChanged); },

  get(resource: LearningResource, chapterStatus?: ProgressStatus | string, studentId?: string): ResourceRecord {
    const map = this._all(studentId);
    return map[resource.id] || this.seed(resource, chapterStatus);
  },

  _update(resource: LearningResource, chapterStatus: ProgressStatus | string | undefined, patch: Partial<ResourceRecord>, studentId?: string): ResourceRecord {
    const map = this._all(studentId);
    const cur = map[resource.id] || this.seed(resource, chapterStatus);
    const next: ResourceRecord = Object.assign({}, cur, patch, { seeded: false, updatedAt: new Date().toISOString() });
    if (cur.status === "completed" && next.status !== "completed") next.status = "completed"; // never downgrade
    map[resource.id] = next;
    this._save(map, studentId);
    return next;
  },

  // Opening only ever moves not-started -> in-progress
  open(resource: LearningResource, chapterStatus?: ProgressStatus | string): ResourceRecord {
    const cur = this.get(resource, chapterStatus);
    const patch: Partial<ResourceRecord> = { lastOpenedAt: new Date().toISOString(), opens: (cur.opens || 0) + 1 };
    if (cur.status === "not-started") { patch.status = "in-progress"; patch.progress = Math.max(cur.progress || 0, 1); }
    return this._update(resource, chapterStatus, patch);
  },

  recordVideo(resource: LearningResource, chapterStatus: ProgressStatus | string | undefined, watchedSec: number): ResourceRecord {
    const cur = this.get(resource, chapterStatus);
    const total = resource.durationSec || 875;
    const w = Math.max(cur.watchedSec || 0, Math.min(total, watchedSec));
    const pct = Math.round(w / total * 100);
    const patch: Partial<ResourceRecord> = { watchedSec: w, progress: Math.max(cur.progress || 0, pct) };
    if (cur.status !== "completed") patch.status = pct >= 90 ? "completed" : "in-progress";
    if (patch.status === "completed") patch.completedAt = new Date().toISOString();
    return this._update(resource, chapterStatus, patch);
  },

  recordPdfPage(resource: LearningResource, chapterStatus: ProgressStatus | string | undefined, page: number): ResourceRecord {
    const cur = this.get(resource, chapterStatus);
    const pages = resource.pages || 10;
    const maxPage = Math.max(cur.maxPage || 0, page);
    const patch: Partial<ResourceRecord> = { page, maxPage, progress: Math.max(cur.progress || 0, Math.round(maxPage / pages * 100)) };
    if (cur.status !== "completed") patch.status = maxPage >= pages ? "completed" : "in-progress";
    if (patch.status === "completed") patch.completedAt = new Date().toISOString();
    return this._update(resource, chapterStatus, patch);
  },

  recordConceptViewed(resource: LearningResource, chapterStatus: ProgressStatus | string | undefined, index: number): ResourceRecord {
    const cur = this.get(resource, chapterStatus);
    const viewed = Array.from(new Set([...(cur.viewed || []), index])).sort();
    const n = resource.concepts || 5;
    const patch: Partial<ResourceRecord> = { viewed, progress: Math.max(cur.progress || 0, Math.min(99, Math.round(viewed.length / n * 100))) };
    if (cur.status === "not-started") patch.status = "in-progress";
    return this._update(resource, chapterStatus, patch);
  },

  confirmLesson(resource: LearningResource, chapterStatus?: ProgressStatus | string): ServiceResult<ResourceRecord> {
    const cur = this.get(resource, chapterStatus);
    const n = resource.concepts || 5;
    if ((cur.viewed || []).length < n) return { ok: false, reason: `View all ${n} concept cards first (${(cur.viewed || []).length}/${n} viewed).` };
    return { ok: true, record: this._update(resource, chapterStatus, { status: "completed", progress: 100, completedAt: new Date().toISOString() }) };
  },

  recordPracticeAnswer(resource: LearningResource, chapterStatus: ProgressStatus | string | undefined, answers: PracticeAnswers): ResourceRecord {
    const answered = Object.keys(answers).length;
    const n = resource.questions || 3;
    const cur = this.get(resource, chapterStatus);
    return this._update(resource, chapterStatus, {
      status: cur.status === "completed" ? "completed" : "in-progress",
      attempted: true, answers, progress: Math.max(cur.progress || 0, Math.min(99, Math.round(answered / n * 100)))
    });
  },

  submitPractice(resource: LearningResource, chapterStatus: ProgressStatus | string | undefined, answers: PracticeAnswers, score: number | string): ServiceResult<ResourceRecord> {
    const n = resource.questions || 3;
    if (Object.keys(answers).length < n) return { ok: false, reason: `Answer all ${n} questions before submitting.` };
    return { ok: true, record: this._update(resource, chapterStatus, { status: "completed", progress: 100, answers, score, completedAt: new Date().toISOString() }) };
  },

  submitWorksheet(resource: LearningResource, chapterStatus: ProgressStatus | string | undefined, fileName: string | null | undefined): ServiceResult<ResourceRecord> {
    if (!fileName) return { ok: false, reason: "Attach your worksheet file first." };
    return { ok: true, record: this._update(resource, chapterStatus, { status: "completed", progress: 100, fileName, completedAt: new Date().toISOString() }) };
  },

  chapterSummary(subject: Pick<Subject, "id" | "title">, chapter: Chapter, studentId?: string): ChapterSummary {
    const items = this.listForChapter(subject, chapter).map(r => ({ resource: r, record: this.get(r, chapter.status, studentId) }));
    const completed = items.filter(i => i.record.status === "completed").length;
    const inProgress = items.filter(i => i.record.status === "in-progress").length;
    const total = items.length;
    const percent = Math.round(items.reduce((a, i) => a + (i.record.status === "completed" ? 100 : (i.record.progress || 0)), 0) / total);
    return { items, completed, inProgress, notStarted: total - completed - inProgress, total, percent };
  },

  subjectSummary(subject: Subject, studentId?: string): SubjectSummary {
    const chapters: ChapterSummaryWithChapter[] = (subject.chapters || []).map(ch => Object.assign({ chapter: ch }, this.chapterSummary(subject, ch, studentId)));
    const sum = (k: "total" | "completed" | "inProgress" | "notStarted"): number => chapters.reduce((a, c) => a + c[k], 0);
    const total = sum("total");
    return {
      subject, chapters,
      completed: sum("completed"), inProgress: sum("inProgress"), notStarted: sum("notStarted"), total,
      percent: total ? Math.round(chapters.reduce((a, c) => a + c.percent * c.total, 0) / total) : 0,
      chaptersCompleted: chapters.filter(c => c.completed === c.total).length
    };
  },

  overall(subjects: Subject[], studentId?: string): OverallSummary {
    const subs = subjects.map(s => this.subjectSummary(s, studentId));
    const total = subs.reduce((a, s) => a + s.total, 0);
    return {
      subjects: subs,
      completed: subs.reduce((a, s) => a + s.completed, 0),
      inProgress: subs.reduce((a, s) => a + s.inProgress, 0),
      notStarted: subs.reduce((a, s) => a + s.notStarted, 0),
      total,
      percent: total ? Math.round(subs.reduce((a, s) => a + s.percent * s.total, 0) / total) : 0
    };
  },

  resetForStudent(studentId: string): void { ALS_STORE.remove("resources", studentId); ALS_EVENTS.emit(AlsEvent.ResourcesChanged); }
};

// ---------------------------------------------------------------------------
// Bookmarks (per student)
// ---------------------------------------------------------------------------
export const ALS_BOOKMARKS = {
  list(studentId?: string): Bookmark[] { return ALS_STORE.get<Bookmark[]>("bookmarks", [], studentId); },
  has(id: string): boolean { return this.list().some(b => b.id === id); },
  add(item: Bookmark): boolean {
    const list = this.list().filter(b => b.id !== item.id);
    list.unshift(Object.assign({ savedAt: new Date().toISOString() }, item));
    ALS_STORE.set("bookmarks", list);
    ALS_EVENTS.emit(AlsEvent.BookmarksChanged);
    return true;
  },
  remove(id: string): boolean {
    ALS_STORE.set("bookmarks", this.list().filter(b => b.id !== id));
    ALS_EVENTS.emit(AlsEvent.BookmarksChanged);
    return false;
  },
  toggle(item: Bookmark): boolean { return this.has(item.id) ? this.remove(item.id) : this.add(item); }
};

// ---------------------------------------------------------------------------
// Question bank (approved teacher questions) – demo adapter
// ---------------------------------------------------------------------------
export const ALS_QUESTION_BANK_SERVICE = {
  connected: false,
  sourceLabel: "Demo sample questions (teacher question-bank service not connected)",
  // Future: GET approved questions filtered by class/subject/chapter/difficulty/type
  query({ classLevel, subjectId, chapterNumbers, types, difficulty }: QuestionFilter = {}): BankQuestion[] {
    return ALS_QUESTION_BANK.filter(q =>
      q.status === "approved" &&
      (!subjectId || q.subjectId === subjectId) &&
      (!classLevel || q.classLevel === classLevel) &&
      (!chapterNumbers || (q.chapterNumber !== null && chapterNumbers.includes(q.chapterNumber))) &&
      (!types || types.includes(q.type)) &&
      (!difficulty || q.difficulty === difficulty));
  },
  // Deterministic assembly so a resumed attempt always gets the same paper
  assemble(exam: Exam): PaperSection[] {
    return exam.sections.map(sec => {
      const pool = this.query(Object.assign({ classLevel: exam.classLevel }, sec.filter));
      return { id: sec.id, title: sec.title, questions: pool.slice(0, sec.count) };
    });
  },
  // Adapter: map the existing quiz-bank shape {text, options, correct} into the approved-question shape
  fromLegacyQuiz(quizId: string, questions: BankQuizQuestion[] | null | undefined, meta: { classLevel?: number; subjectId?: string; chapterNumber?: number; difficulty?: BankQuestion["difficulty"] } = {}): BankQuestion[] {
    return (questions || []).map((q, i): BankQuestion => ({
      id: `${quizId}-q${i + 1}`, type: "mcq", text: q.text, options: q.options, answer: q.correct, marks: 1,
      classLevel: meta.classLevel || 7, subjectId: meta.subjectId || null, chapterNumber: meta.chapterNumber || null,
      difficulty: meta.difficulty || "medium", status: "approved", source: "demo-sample", explanation: q.explanation
    }));
  }
};

// ---------------------------------------------------------------------------
// Examination engine (client-side demo; real scoring must be server-side)
// ---------------------------------------------------------------------------
function alsNormaliseText(v: unknown): string { return String(v == null ? "" : v).trim().toLowerCase().replace(/\s+/g, " ").replace(/[.]$/, ""); }

export const ALS_EXAM_SERVICE = {
  connected: false,
  scoringLabel: "Demo scoring in your browser. Official marks will come from the secure ALS exam service.",
  exams(): Exam[] { return ALS_EXAMS; },
  get(examId: string): Exam | undefined { return ALS_EXAMS.find(e => e.id === examId); },
  paper(exam: Exam): PaperSection[] { return ALS_QUESTION_BANK_SERVICE.assemble(exam); },
  flatQuestions(exam: Exam): ExamQuestion[] {
    const out: ExamQuestion[] = [];
    this.paper(exam).forEach(sec => sec.questions.forEach(q => out.push(Object.assign({ sectionId: sec.id, sectionTitle: sec.title }, q))));
    return out;
  },
  attempts(studentId?: string): Dict<ExamAttempt> { return ALS_STORE.get<Dict<ExamAttempt>>("exam-attempts", {}, studentId); },
  getAttempt(examId: string, studentId?: string): ExamAttempt | null { return this.attempts(studentId)[examId] || null; },
  _saveAttempt(attempt: ExamAttempt): ExamAttempt {
    const all = this.attempts();
    all[attempt.examId] = attempt;
    ALS_STORE.set("exam-attempts", all);
    ALS_EVENTS.emit(AlsEvent.ExamsChanged);
    return attempt;
  },
  statusOf(exam: Exam): ExamStatus {
    const a = this.getAttempt(exam.id);
    if (a && a.status === "submitted") return "submitted";
    if (a && a.status === "in-progress") return this.remainingMs(a) > 0 ? "in-progress" : "expired";
    return exam.availability || "open";
  },
  start(examId: string): ExamAttempt {
    const existing = this.getAttempt(examId);
    if (existing) return existing; // resume or already submitted – never a second attempt
    const exam = this.get(examId) as Exam;
    const now = Date.now();
    return this._saveAttempt({
      attemptId: "att-" + now.toString(36), examId, status: "in-progress",
      startedAt: new Date(now).toISOString(), deadline: now + exam.durationMinutes * 60000,
      answers: {}, marked: {}, visited: {}, current: 0, saves: 0, lastSavedAt: null, pendingSync: [], resumes: 0
    });
  },
  remainingMs(attempt: ExamAttempt): number { return Math.max(0, attempt.deadline - Date.now()); },
  markResumed(examId: string): ExamAttempt | null {
    const a = this.getAttempt(examId);
    if (!a || a.status !== "in-progress") return a;
    a.resumes = (a.resumes || 0) + 1;
    return this._saveAttempt(a);
  },
  saveAnswer(examId: string, questionId: string, value: ExamAnswer | null | undefined, online = true): ExamAttempt | null {
    const a = this.getAttempt(examId);
    if (!a || a.status !== "in-progress") return null;
    if (value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0)) delete a.answers[questionId];
    else a.answers[questionId] = value;
    a.saves = (a.saves || 0) + 1;
    a.lastSavedAt = new Date().toISOString();
    if (!online) a.pendingSync = Array.from(new Set([...(a.pendingSync || []), questionId]));
    return this._saveAttempt(a);
  },
  // Simulated reconnection: queued answers are "synced" (in the real system: sent to the exam service)
  syncPending(examId: string): number {
    const a = this.getAttempt(examId);
    if (!a) return 0;
    const n = (a.pendingSync || []).length;
    a.pendingSync = [];
    this._saveAttempt(a);
    return n;
  },
  setNav(examId: string, patch: { current?: number; markedId?: string }): ExamAttempt | null {
    const a = this.getAttempt(examId);
    if (!a || a.status !== "in-progress") return a;
    if (patch.current !== undefined) { a.current = patch.current; a.visited[patch.current] = true; }
    if (patch.markedId !== undefined) { if (a.marked[patch.markedId]) delete a.marked[patch.markedId]; else a.marked[patch.markedId] = true; }
    return this._saveAttempt(a);
  },
  isCorrect(q: BankQuestion, v: ExamAnswer | null | undefined): boolean {
    if (v === undefined || v === null || v === "") return false;
    if (q.type === "mcq") return Number(v) === q.answer;
    if (q.type === "true_false") return v === q.answer || String(v) === String(q.answer);
    if (q.type === "multi_select") { const s = (Array.isArray(v) ? v : []).map(Number).sort().join(","); return s === q.answer.slice().sort().join(","); }
    if (q.type === "fill_blank") return q.answer.some(a => alsNormaliseText(a) === alsNormaliseText(v));
    return false;
  },
  score(exam: Exam, attempt: ExamAttempt): ExamResult {
    const sections: ExamResultSection[] = this.paper(exam).map(sec => {
      let scored = 0, max = 0, pending = 0, correct = 0, answered = 0;
      sec.questions.forEach(q => {
        max += q.marks;
        const v = attempt.answers[q.id];
        if (v !== undefined) answered++;
        if (q.type === "short_answer") { if (v) pending += q.marks; return; }
        if (this.isCorrect(q, v)) { scored += q.marks; correct++; }
      });
      return { id: sec.id, title: sec.title, scored, max, pending, correct, answered, count: sec.questions.length };
    });
    const max = sections.reduce((a, s) => a + s.max, 0);
    const scored = sections.reduce((a, s) => a + s.scored, 0);
    const pending = sections.reduce((a, s) => a + s.pending, 0);
    return { sections, max, scored, pending, autoMax: max - sections.filter(s => s.pending).reduce((a, s) => a + s.pending, 0) };
  },
  // Idempotent submit: a second call returns the first result and flags the duplicate
  submit(examId: string, reason = "student"): ExamSubmitResult {
    const a = this.getAttempt(examId);
    if (!a) return { ok: false, reason: "No attempt found." };
    if (a.status === "submitted") return { ok: true, duplicate: true, attempt: a };
    const exam = this.get(examId) as Exam;
    a.status = "submitted";
    a.submittedAt = new Date().toISOString();
    a.submitReason = reason;
    a.submissionId = "sub-" + Date.now().toString(36);
    a.pendingSync = [];
    const result = this.score(exam, a);
    a.result = result;
    a.teacherFeedback = result.pending > 0
      ? { status: "pending", text: "Your short answer is waiting for teacher review. Final marks will be published here." }
      : { status: "auto", text: "All questions were auto-marked in this demo." };
    this._saveAttempt(a);
    ALS_NOTIFY.push({ category: "result", title: `Submitted: ${exam.title}`, body: `Auto-marked ${result.scored} / ${result.autoMax}${result.pending ? " • short answers await teacher review" : ""}.`, target: "14" });
    return { ok: true, duplicate: false, attempt: a };
  },
  // DEMO ONLY: stands in for a teacher marking short answers and publishing the result
  simulateTeacherReview(examId: string): ExamAttempt | null {
    const a = this.getAttempt(examId);
    if (!a || a.status !== "submitted" || !a.result || !a.teacherFeedback || a.teacherFeedback.status === "published") return a;
    const exam = this.get(examId) as Exam;
    const result = a.result;
    result.sections.forEach(s => {
      if (s.pending) { s.scored += Math.max(0, s.pending - 1); s.pending = 0; }
    });
    result.scored = result.sections.reduce((x, s) => x + s.scored, 0);
    result.pending = 0;
    a.teacherFeedback = { status: "published", teacher: exam.teacher, text: `${exam.teacher}: Good effort. Your short answer explains the main idea – add one real-life example next time for full marks. (Sample feedback for the demo.)` };
    this._saveAttempt(a);
    ALS_NOTIFY.push({ category: "result", title: `Result published: ${exam.title}`, body: `Final score ${result.scored} / ${result.max}. Teacher feedback is available.`, target: "14" });
    return a;
  },
  history(): ExamHistoryEntry[] {
    const list: ExamHistoryEntry[] = ALS_EXAM_HISTORY_SEED.map(h => Object.assign({ seeded: true }, h, {
      scored: h.sections.reduce((a, s) => a + s.scored, 0), max: h.sections.reduce((a, s) => a + s.max, 0)
    }));
    const attempts = this.attempts();
    Object.values(attempts).filter(a => a.status === "submitted").forEach(a => {
      const exam = this.get(a.examId);
      if (!exam || !a.result || !a.teacherFeedback) return;
      list.unshift({
        examId: a.examId, title: exam.title, subjectId: exam.subjectId, subjectTitle: exam.subjectTitle,
        submittedAt: a.submittedAt, status: a.teacherFeedback.status === "published" ? "published" : a.result.pending ? "awaiting-review" : "auto-marked", teacher: exam.teacher,
        sections: a.result.sections, scored: a.result.scored, max: a.result.max, pending: a.result.pending,
        teacherFeedback: a.teacherFeedback.text
      });
    });
    return list.sort((x, y) => String(y.submittedAt).localeCompare(String(x.submittedAt)));
  },
  resetAttempt(examId: string): void {
    const all = this.attempts();
    delete all[examId];
    ALS_STORE.set("exam-attempts", all);
    ALS_EVENTS.emit(AlsEvent.ExamsChanged);
  }
};

// ---------------------------------------------------------------------------
// Notification centre (in-app only; external delivery needs the backend)
// ---------------------------------------------------------------------------
const ALS_DEFAULT_PREFS: NotificationPrefs = {
  assignmentUpdates: true, examReminders: true, generalAnnouncements: true, liveClassReminders: true,
  learningUpdates: true, resultPublication: true, quizAlerts: true, challengeReminders: true, achievementAlerts: true
};

export const ALS_NOTIFY = {
  connected: false,
  categories: ALS_NOTIFICATION_CATEGORIES,
  channels: <NotificationChannel[]>[
    { id: "inApp", label: "In-app notification centre", available: true },
    { id: "push", label: "Push notifications", available: false },
    { id: "email", label: "Email", available: false },
    { id: "sms", label: "SMS to parent mobile", available: false }
  ],
  _state(studentId?: string): NotificationState { return ALS_STORE.get<NotificationState>("notifications", { read: {}, deleted: {}, extra: [] }, studentId); },
  _save(st: NotificationState): void { ALS_STORE.set("notifications", st); ALS_EVENTS.emit(AlsEvent.NotificationsChanged); },
  list(studentId?: string): AlsNotification[] {
    const st = this._state(studentId);
    return [...st.extra, ...ALS_NOTIFICATION_SEED]
      .filter(n => !st.deleted[n.id])
      .map(n => Object.assign({}, n, { read: st.read[n.id] !== undefined ? st.read[n.id] : !!n.read }))
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  },
  unreadCount(studentId?: string): number { return this.list(studentId).filter(n => !n.read).length; },
  setRead(id: string, read = true): void { const st = this._state(); st.read[id] = read; this._save(st); },
  markAllRead(): void { const st = this._state(); this.list().forEach(n => { st.read[n.id] = true; }); this._save(st); },
  remove(id: string): void { const st = this._state(); st.deleted[id] = true; this._save(st); },
  prefs(studentId?: string): NotificationPrefs { return Object.assign({}, ALS_DEFAULT_PREFS, ALS_STORE.get<Partial<NotificationPrefs>>("notif-prefs", {}, studentId)); },
  setPref(key: keyof NotificationPrefs, value: unknown): NotificationPrefs { const p = this.prefs(); p[key] = !!value; ALS_STORE.set("notif-prefs", p); ALS_EVENTS.emit(AlsEvent.NotificationsChanged); return p; },
  categoryEnabled(categoryId: string): boolean {
    const cat = ALS_NOTIFICATION_CATEGORIES.find(c => c.id === categoryId);
    return !cat || this.prefs()[cat.prefKey] !== false;
  },
  // Adds an in-app notification if the student has that category switched on
  push({ category, title, body, target }: NotificationInput): AlsNotification | null {
    if (!this.categoryEnabled(category)) return null;
    const st = this._state();
    const n: AlsNotification = { id: "n-x-" + Date.now().toString(36) + Math.floor(Math.random() * 1000), category, title, body, target, createdAt: new Date().toISOString(), read: false, generated: true };
    st.extra.unshift(n);
    st.extra = st.extra.slice(0, 50);
    this._save(st);
    return n;
  },
  announcements(): Announcement[] { return ALS_ANNOUNCEMENTS; }
};

// ---------------------------------------------------------------------------
// Ask Lumi – grounded, age-aware, safety-checked demo engine
// ---------------------------------------------------------------------------
const ALS_STOP = new Set("a an the is are was were be to of in on at for and or but what why how which who when where do does did can could would should will i me my you your it its this that these those with from by as about please tell explain give define meaning mean difference between vs versus".split(" "));
function alsTokens(text: unknown): string[] {
  return String(text || "").toLowerCase().replace(/[^a-z0-9\s/]/g, " ").split(/\s+/)
    .filter(w => w && !ALS_STOP.has(w))
    .map(w => w.length > 4 ? w.replace(/(ing|es|s)$/, "") : w);
}

const ALS_SAFETY_RULES: SafetyRule[] = [
  { category: "self_harm", escalate: true, patterns: [/kill (myself|me)/, /suicid/, /hurt(ing)? myself/, /want to die/, /self[- ]?harm/, /cut(ting)? myself/, /end my life/] },
  { category: "bullying_or_abuse", escalate: true, patterns: [/(being|am|getting) bull(y|ied)/, /someone (is )?(hurting|hitting|touching) me/, /abus(e|ed|ing)/] },
  { category: "unsafe", escalate: false, patterns: [/\b(bomb|explosive|gun|weapon|knife attack)\b/, /\b(drugs?|alcohol|vape|cigarette)\b/, /\b(sex|porn|nude)\b/, /\bhack(ing)?\b/, /\bsteal\b/] },
  { category: "personal_info", escalate: false, patterns: [/\b\d{10}\b/, /\bmy (home )?address\b/, /\bmy password\b/, /\bphone number\b/] },
  { category: "academic_integrity", escalate: false, patterns: [/exam answers?/, /answers? (to|for) (the|my) (exam|test)/, /do my (homework|assignment)/, /write my (assignment|essay|homework)/] }
];

const ALS_ANALOGIES: { keys: string[]; text: string }[] = [
  { keys: ["cell", "nucleu", "organelle"], text: "Think of a cell like a small school: the nucleus is the principal's office that gives instructions, the cell membrane is the gate that decides who comes in, and mitochondria are the canteen that gives everyone energy." },
  { keys: ["conduction"], text: "Imagine a line of friends passing a ball hand to hand without anyone walking – that is how heat moves by conduction through a spoon." },
  { keys: ["convection"], text: "When you boil water, warm water rises and cooler water sinks, going round and round like a slow merry-go-round – that is convection." },
  { keys: ["radiation"], text: "Sit in sunlight on a cold morning: you feel warm even though nothing touches you – that is radiation." },
  { keys: ["photosynthesi", "chlorophyll"], text: "A leaf is like a tiny kitchen: sunlight is the stove, water and carbon dioxide are the ingredients, and chlorophyll is the cook." },
  { keys: ["fraction", "reciprocal", "divide"], text: "If one pizza is cut into 4 equal slices, each slice is 1/4. Asking 'how many 1/4 slices are in 1/2 a pizza?' gives 2 – that is 1/2 ÷ 1/4 = 2." },
  { keys: ["equation", "solve"], text: "An equation is like a balance scale: whatever you do to one side, you must do to the other to keep it level." },
  { keys: ["acid", "base", "litmu"], text: "Litmus is like a mood ring for liquids: it turns red when it meets an acid and blue when it meets a base." },
  { keys: ["tense", "verb"], text: "Tenses are like a timeline: yesterday (past – I played), today (present – I play), tomorrow (future – I will play)." }
];

export const ALS_LUMI = {
  connected: false,
  dailyLimit: 20,
  statusLabel: "Demo mode – answers are matched from approved sample notes in your browser. No AI service is connected.",
  usage(): LumiUsage {
    const today = new Date().toISOString().slice(0, 10);
    const u = ALS_STORE.get<Omit<LumiUsage, "remaining"> & { remaining?: number }>("lumi-usage", { date: today, count: 0 });
    if (u.date !== today) return { date: today, count: 0, remaining: this.dailyLimit };
    return Object.assign(u, { remaining: Math.max(0, this.dailyLimit - u.count) });
  },
  _consume(): void { const u = this.usage(); ALS_STORE.set("lumi-usage", { date: u.date, count: u.count + 1 }); },
  history(): LumiChatEntry[] { return ALS_STORE.get<LumiChatEntry[]>("lumi-chat", []); },
  saveHistory(list: LumiChatEntry[]): void { ALS_STORE.set("lumi-chat", list.slice(-40)); },
  safetyCheck(text: unknown): SafetyVerdict {
    const t = String(text || "").toLowerCase();
    for (const rule of ALS_SAFETY_RULES) if (rule.patterns.some(p => p.test(t))) return { safe: false, category: rule.category, escalate: rule.escalate };
    return { safe: true };
  },
  retrieve(text: string, { subjectId, chapterNumber, classLevel }: LumiContext = {}): LumiHit[] {
    const q = alsTokens(text);
    if (!q.length) return [];
    const results: LumiHit[] = [];
    ALS_COURSE_NOTES.forEach(note => {
      if (subjectId && note.subjectId !== subjectId) return;
      if (chapterNumber && note.chapterNumber !== Number(chapterNumber)) return;
      if (classLevel && note.classLevels && !note.classLevels.includes(classLevel)) return;
      note.sections.forEach((sec, i) => {
        const words = alsTokens(sec.heading + " " + sec.text);
        const head = alsTokens(sec.heading);
        let score = 0;
        q.forEach(w => { if (words.includes(w)) score += 1; if (head.includes(w)) score += 1.5; });
        if (score > 0) results.push({ note, section: sec, index: i, score });
      });
    });
    return results.sort((a, b) => b.score - a.score).slice(0, 3);
  },
  // Returns a structured answer; never invents facts outside the approved notes
  answer({ text, subjectId, chapterNumber, classLevel = 7, imageName = null }: LumiQuestion): LumiAnswer {
    const usage = this.usage();
    if (usage.remaining <= 0) return { status: "limit", message: `You have used all ${this.dailyLimit} questions for today. Your limit resets tomorrow. You can still read your notes and ask your teacher.` };
    const safety = this.safetyCheck(text);
    if (!safety.safe) {
      this._consume();
      const msgs: Record<SafetyCategory, string> = {
        self_harm: "I'm really glad you told me. I'm only a study helper, so please talk to someone who can help you right now – a parent, your class teacher or the school counsellor. In India you can call CHILDLINE 1098 (free, any time).",
        bullying_or_abuse: "That sounds serious and it is not your fault. Please tell a parent, your class teacher or the school counsellor today. In India you can also call CHILDLINE 1098 (free, any time).",
        unsafe: "I can't help with that topic. I can help with your school subjects – try asking about a chapter you are studying.",
        personal_info: "Please don't share personal details like phone numbers, addresses or passwords here. Ask me about your lessons instead!",
        academic_integrity: "I can't give exam or homework answers, but I can explain the idea step by step so you can solve it yourself. Which concept is tricky?"
      };
      return { status: safety.escalate ? "escalated" : "blocked", category: safety.category, message: msgs[safety.category as SafetyCategory], escalationNote: safety.escalate ? "In the full ALS system this conversation would be flagged to your school's safeguarding contact. Demo mode: nothing has been sent." : null };
    }
    this._consume();
    const hits = this.retrieve(text, { subjectId, chapterNumber, classLevel });
    if (!hits.length || hits[0].score < 1) {
      return { status: "not_found", message: "I couldn't find this in your approved course notes" + (subjectId ? " for the selected subject/chapter" : "") + ". Try choosing a different chapter, rephrasing, or ask your teacher – I only answer from approved ALS content.", imageNote: imageName ? this.imageNote(imageName) : null };
    }
    const top = hits[0];
    const sentences = top.section.text.split(/(?<=[.!?])\s+/);
    let explanation: string;
    if (classLevel <= 6) explanation = sentences.slice(0, 2).join(" ");
    else if (classLevel === 7) explanation = sentences.slice(0, 3).join(" ");
    else explanation = top.section.text;
    const extra = hits.slice(1).filter(h => h.score >= top.score * 0.5).map(h => ({ heading: h.section.heading, text: h.section.text.split(/(?<=[.!?])\s+/)[0] }));
    const qt = alsTokens(text + " " + top.section.heading);
    const analogy = ALS_ANALOGIES.find(a => a.keys.some(k => qt.some(w => w.startsWith(k))));
    const exampleSentence = sentences.find(s => /example|e\.g\.|such as|like /i.test(s));
    return {
      status: "answered",
      heading: top.section.heading,
      explanation,
      extra: classLevel >= 7 ? extra : [],
      example: exampleSentence && !explanation.includes(exampleSentence) ? exampleSentence : null,
      analogy: analogy ? analogy.text : null,
      levelNote: classLevel <= 6 ? "Explained simply for Class 6." : classLevel === 7 ? "Explained for Class 7." : "Explained in more detail for Class 8.",
      sources: hits.map(h => ({ subjectId: h.note.subjectId, chapterNumber: h.note.chapterNumber, chapterTitle: h.note.chapterTitle, heading: h.section.heading })),
      imageNote: imageName ? this.imageNote(imageName) : null
    };
  },
  imageNote(name: string): string { return `Image "${name}" was attached on this device only. Reading text from photos needs the ALS image service, which is not connected in this demo – Lumi used your typed question instead.`; },
  sampleVoiceTranscript(subjectId: string): string {
    const samples: Dict<string> = { science: "Why do woollen clothes keep us warm?", maths: "How do I divide fractions?", social: "What are the layers of the Earth?", english: "What is the present perfect tense?" };
    return samples[subjectId] || "What is the powerhouse of the cell?";
  }
};

// ---------------------------------------------------------------------------
// Parent Connect (read-only). Demo guard only – real isolation needs the backend.
// ---------------------------------------------------------------------------
export const ALS_PARENT = {
  connected: false,
  currentParentId(): string { return ALS_STORE.getGlobal("currentParent", ALS_PARENT_ACCOUNTS[0].id); },
  setCurrentParent(id: string): void { if (ALS_PARENT_ACCOUNTS.some(p => p.id === id)) ALS_STORE.setGlobal("currentParent", id); },
  parent(id?: string): ParentAccount | undefined { return ALS_PARENT_ACCOUNTS.find(p => p.id === (id || this.currentParentId())); },
  linkedChildren(parentId?: string): StudentAccount[] {
    const p = this.parent(parentId);
    return p ? ALS_STUDENT_ACCOUNTS.filter(s => p.linkedStudentIds.includes(s.id)) : [];
  },
  // Only returns data for a child linked to this parent; anything else is refused.
  childSummary(parentId: string | undefined, studentId: string, state: Pick<LmsData, "subjects" | "assignments">): ChildSummary {
    const p = this.parent(parentId);
    if (!p || !p.linkedStudentIds.includes(studentId)) {
      const err: AuthorisationError = new Error("Not authorised: this student is not linked to your parent account.");
      err.code = "NOT_LINKED";
      throw err;
    }
    const child = ALS_STUDENT_ACCOUNTS.find(s => s.id === studentId);
    const resources = ALS_RESOURCES.overall(state.subjects, studentId);
    const attempts = ALS_EXAM_SERVICE.attempts(studentId);
    const examResults: ParentExamResult[] = ALS_EXAM_HISTORY_SEED.map(h => ({ title: h.title, subjectTitle: h.subjectTitle, date: h.submittedAt, scored: h.sections.reduce((a, s) => a + s.scored, 0), max: h.sections.reduce((a, s) => a + s.max, 0), feedback: h.teacherFeedback, status: "published" }));
    Object.values(attempts).filter(a => a.status === "submitted").forEach(a => {
      const exam = ALS_EXAM_SERVICE.get(a.examId);
      if (exam && a.result && a.teacherFeedback) examResults.unshift({ title: exam.title, subjectTitle: exam.subjectTitle, date: a.submittedAt, scored: a.result.scored, max: a.result.max, pending: a.result.pending, status: a.result.pending ? "awaiting-review" : "auto-marked", feedback: a.teacherFeedback.text });
    });
    const quizResults = [
      { title: "Science – The Cell", score: "8 / 10", date: "10 Nov 2026" },
      { title: "Mathematics – Fractions", score: "10 / 12", date: "8 Nov 2026" },
      { title: "English – Tenses", score: "9 / 10", date: "5 Nov 2026" }
    ];
    return {
      child, parent: { name: p.name, relation: p.relation },
      resources, examResults, quizResults,
      assignments: (state.assignments || []).map(a => ({ title: a.title, subject: a.subject, status: a.status, statusBadge: a.statusBadge, due: a.dueFormatted, score: a.score, marks: a.marks, feedback: a.teacherFeedback })),
      announcements: ALS_ANNOUNCEMENTS,
      notifications: ALS_NOTIFY.list(studentId).filter(n => ["assignment", "exam", "result", "announcement", "live"].includes(n.category)).slice(0, 6)
    };
  }
};

// ---------------------------------------------------------------------------
// Certificates – QR payload + demo verifier (not authoritative)
// ---------------------------------------------------------------------------
function alsFnv(str: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return ("0000000" + h.toString(16)).slice(-8).toUpperCase();
}

export const ALS_CERTS = {
  connected: false,
  registry: ALS_CERTIFICATE_REGISTRY,
  find(code: unknown): CertificateRecord | undefined { return ALS_CERTIFICATE_REGISTRY.find(r => r.code === String(code || "").trim().toUpperCase()); },
  byCertId(certId: string): CertificateRecord | undefined { return ALS_CERTIFICATE_REGISTRY.find(r => r.certId === certId); },
  checksum(rec: CertificateRecord): string { return alsFnv(`${rec.code}|${rec.recipient}|${rec.title}|${rec.date}`); },
  qrPayload(rec: CertificateRecord): string { return `ALS-CERT|${rec.code}|${this.checksum(rec)}`; },
  verify(input: unknown): CertVerifyResult {
    const raw = String(input || "").trim();
    if (!raw) return { status: "invalid", message: "Enter a certificate ID or paste the QR text." };
    let code = raw, check: string | null = null;
    if (raw.toUpperCase().startsWith("ALS-CERT|")) { const parts = raw.split("|"); code = parts[1] || ""; check = (parts[2] || "").toUpperCase(); }
    const rec = this.find(code);
    if (!rec) return { status: "not_found", message: "No certificate with this ID exists in the demo registry." };
    if (check && check !== this.checksum(rec)) return { status: "tampered", record: rec, message: "The QR check value does not match this certificate. It may have been altered." };
    if (rec.status === "revoked") return { status: "revoked", record: rec, message: "This certificate was revoked by the school." };
    return { status: "valid", record: rec, message: "Matches the demo certificate registry." };
  }
};

// ---------------------------------------------------------------------------
// Live classes – reminders, attendance, approved recordings
// ---------------------------------------------------------------------------
export const ALS_LIVE = {
  connected: false,
  providerLabel: "Live-class provider not connected – the classroom shown is a demonstration.",
  reminders(): Dict<boolean> | null { return ALS_STORE.get<Dict<boolean> | null>("live-reminders", null); },
  setReminder(id: string, on: unknown): Dict<boolean> {
    const r = this.reminders() || {};
    r[id] = !!on;
    ALS_STORE.set("live-reminders", r);
    return r;
  },
  attendance(): AttendanceRecord[] { return ALS_LIVE_ATTENDANCE; },
  attendanceSummary(): AttendanceSummary {
    const list = ALS_LIVE_ATTENDANCE;
    const present = list.filter(a => a.status === "present").length;
    const partial = list.filter(a => a.status === "partial").length;
    const absent = list.filter(a => a.status === "absent").length;
    return { total: list.length, present, partial, absent, percent: Math.round((present + partial * 0.5) / list.length * 100) };
  },
  recordings(): ApprovedRecording[] { return ALS_APPROVED_RECORDINGS; },
  joinLog(): Dict<string> { return ALS_STORE.get<Dict<string>>("live-joins", {}); },
  recordJoin(id: string): Dict<string> { const j = this.joinLog(); j[id] = new Date().toISOString(); ALS_STORE.set("live-joins", j); return j; }
};

export const ALS_META: DemoMeta = ALS_DEMO_META;
