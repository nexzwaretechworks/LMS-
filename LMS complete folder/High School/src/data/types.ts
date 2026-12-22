export type SubjectId = 'maths' | 'science' | 'english' | 'social' | 'tamil';
export type ClassNo = 9 | 10;

export interface Subject {
  id: SubjectId;
  name: string;
  short: string;
  note?: string;
  chapters: string[];
}

/** What a student reads. Questions and answers stay on the server. */
export interface LessonContent {
  concept: string[];
  equations?: string[];
  conclusion: string;
  figure?: 'lines' | 'parabola';
  example: { problem: string; steps: string[] };
  keyPoints: string[];
}

/** [question, options, index of correct option, explanation] – text supports $math$ */
export type Question = [q: string, options: string[], answer: number, why: string];
/** Lesson source files in server/content, loaded into the database by the seed command. */
export interface Lesson extends LessonContent {
  practice: Question[];
  test: Question[];
  videoUrl?: string;
}

// ---- What the server sends ----

export interface Student {
  id: string; email: string; name: string; cls: ClassNo; section: string; avatar: 'kavin' | 'meera';
  rollNo: string; guardian: string; phone: string;
}
export interface Chapter {
  id: string; n: number; title: string; last: string | null;
  theory: number; video: number; practice: number; test: number;
  best: number | null; solved: number; total: number; testId: string | null;
  pct: number; completed: boolean; started: boolean; published: boolean;
}
export type ResourceKind = 'lesson' | 'video' | 'pdf';
export interface Resource {
  id: string; kind: ResourceKind; title: string; units: number; file_id: string | null;
  n: number; chapter: string; code: SubjectId; subject: string;
  pct: number; position: number; completed_at: string | null; updated_at: string | null; saved: string | null; status: string;
}
export interface TestResult { id: string; attempt: string; subject: SubjectId; title: string; score: number; at: string; kind: string }
export type QType = 'single' | 'multi' | 'truefalse' | 'number' | 'written';
export interface Exam {
  id: string; kind: 'exam' | 'chapter_test'; title: string; instructions: string; opens_at: string | null; closes_at: string | null;
  minutes: number; attempts_allowed: number; pass_mark: number; code: SubjectId; subject: string; n: number | null;
  questions: number; marks: number; used: number; open_id: string | null; open_deadline: string | null; answered: number; last_id: string | null;
  best: number | null; state: 'in_progress' | 'upcoming' | 'open' | 'closed' | 'done'; waiting: boolean;
}
export interface FileInfo { id: string; name: string; size: number; scan: string }
export interface Assignment {
  id: string; subject: SubjectId; subject_name: string; title: string; icon: 'sheet' | 'clipboard' | 'essay' | 'map'; brief: string[];
  marks: number; due: string; teacher: string | null; status: 'todo' | 'draft' | 'submitted' | 'returned' | 'graded';
  body: string | null; submitted_at: string | null; late: boolean | null; saved_at: string | null;
  score: number | null; feedback: string | null; marked_at: string | null; marked_by: string | null; files: FileInfo[];
}
export interface LiveClass {
  id: string; subject: SubjectId; title: string; topic: string; starts: string; ends: string; started_at: string | null; ended_at: string | null;
  status: 'scheduled' | 'live' | 'ended' | 'cancelled' | 'missed'; recording: string | null; teacher: string;
  reminder: boolean; joined: string | null; attendance: 'present' | 'late' | 'absent' | null;
}
export interface Certificate { id: string; title: string; holder: string; date: string; revoked: string | null }
export type BadgeId = 'star' | 'crown' | 'flame' | 'book' | 'target' | 'bolt' | 'medal' | 'rocket';
export type NoteType = 'live' | 'assignment' | 'exam' | 'result' | 'reply' | 'weekly';
export interface Pref { in_app: boolean; email: boolean }
export interface Note { id: string; type: NoteType; title: string; body: string; link: string; at: string; read: boolean }

export interface StudentData {
  student: Student; subjects: Subject[]; chapters: Record<string, Chapter>; lessons: Record<string, LessonContent>; resources: Resource[];
  notes: Record<string, string>; tests: TestResult[]; exams: Exam[]; assignments: Assignment[]; live: LiveClass[];
  points: number; streak: number; activeDays: number; rank: number | null; badges: Record<BadgeId, boolean>; certificates: Certificate[];
  prefs: Record<NoteType, Pref>; connected: { email: boolean; lumi: boolean; voice: boolean };
}
