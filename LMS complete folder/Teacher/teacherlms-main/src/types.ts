export type ClassRoom = { id: string; name: string; subject: string; room: string; icon: 'atom' | 'flask' | 'microscope' | 'dna'; hue: 1 | 2 | 3 | 4 }
export type Subject = 'Physics' | 'Chemistry' | 'Maths' | 'Biology' | 'English'
export type Student = { id: string; roll: number; name: string; classId: string; guardian: string; phone: string; tests: number[]; subjects: Record<Subject, number> }
export type MaterialType = 'SCORM' | 'PDF' | 'Video' | 'Slides' | 'Link'
/** Result of validating a SCORM package. `pending` means validation has not finished (or never ran on an older item). */
export type PackageInfo = { status: 'ready' | 'pending' | 'failed'; version?: string; launch?: string; files?: number; reason?: string }
export type Material = { id: string; title: string; classId: string; subject: string; type: MaterialType; description: string; size: string; file: string; visible: boolean; date: string; package?: PackageInfo }
/** `file` is the uploaded file name only (bytes are not stored in this front end). `rubric` holds marks per criterion id. */
export type Submission = { studentId: string; mark: number | null; at: string; file?: string; feedback?: string; rubric?: Record<string, number> }
export type Criterion = { id: string; name: string; max: number; hint?: string }
export type Assignment = { id: string; title: string; classId: string; due: string; opens: string; maxMark: number; instructions: string; submissions: Submission[]; rubric?: Criterion[]; resources?: string[]; released?: boolean }
export type Question = { text: string; options: string[]; answer: number }
export type QuizAttempt = { studentId: string; score: number; submittedAt: string }
export type Quiz = { id: string; title: string; classId: string; minutes: number; planned: number; questions: Question[]; published: boolean; attempts: number; average: number | null; results?: QuizAttempt[] }
export type Mark = 'P' | 'A' | 'L'
export type Period = { day: number; start: string; end: string; classId: string }
export type ChapterState = 'todo' | 'doing' | 'done'
export type Chapter = { title: string; periods: number; state: ChapterState }
export type Message = { from: 'me' | 'them'; text: string; at: string }
export type Thread = { id: string; name: string; about: string; unread: boolean; messages: Message[] }
export type Activity = { id: string; classId: string; text: string; at: string; kind: 'assignment' | 'material' | 'attendance' | 'quiz' }
export type NotifyPrefs = { submissions: boolean; messages: boolean; attendance: boolean; exams: boolean; live: boolean; approvals: boolean; reviews: boolean }
export type Settings = {
  name: string; email: string; theme: 'system' | 'light' | 'dark'; notify: NotifyPrefs
  phone: string; department: string; designation: string; staffId: string; bio: string
  /** Dashboard getting-started guide was dismissed. */
  guideDone: boolean
}

/* ---------- Phase 1: courses, approval, versions, rights ---------- */
export type ApprovalStatus = 'Draft' | 'Submitted' | 'Under Review' | 'Approved' | 'Rejected' | 'Changes Requested'
export type Licence = 'School-owned' | 'CC BY 4.0' | 'CC BY-SA 4.0' | 'CC BY-NC 4.0' | 'Licensed third-party' | 'Public domain'
export type Access = 'Assigned classes only' | 'All sections of this grade' | 'Staff only'
export type Rights = { owner: string; author: string; licence: Licence; copyright: string; usage: string; access: Access }
export type Resource = { id: string; title: string; type: MaterialType; ref: string; size: string; materialId?: string; package?: PackageInfo }
export type Lesson = { id: string; title: string; summary: string; resources: Resource[] }
export type CourseChapter = { id: string; title: string; lessons: Lesson[] }
export type CourseContent = { title: string; description: string; chapters: CourseChapter[] }
export type CourseVersion = { no: number; at: string; by: string; note: string; content: CourseContent }
export type Course = CourseContent & {
  id: string; subject: string; level: '11' | '12'; stream: string
  status: ApprovalStatus; reviewNote?: string
  /** Working version number. Edits after approval open a new working version. */
  version: number
  /** The approved version learners in assigned classes receive; null until first approval. */
  liveVersion: number | null
  versions: CourseVersion[]
  classIds: string[]; rights: Rights; updatedAt: string; updatedBy: string
}
export type AuditEntity = 'Course' | 'Question' | 'Exam' | 'AI' | 'Assignment' | 'Live class'
export type AuditRecord = { id: string; at: string; by: string; entity: AuditEntity; entityId: string; title: string; action: string; note?: string }

/* ---------- question bank and exams ---------- */
export type QType = 'MCQ' | 'MSQ' | 'TF' | 'Fill' | 'Short' | 'Long'
export type Difficulty = 'Easy' | 'Medium' | 'Hard'
export type QReview = 'Draft' | 'In Review' | 'Approved' | 'Rejected'
export type BankQuestion = {
  id: string; type: QType; text: string
  /** Choice questions only. True/False uses ['True', 'False']. */
  options: string[]; correct: number[]
  /** Fill in the blank: accepted answers separated by "|". Short and long: the model answer. */
  answerText: string
  explanation: string; subject: string; chapter: string; level: '11' | '12'; stream: string
  difficulty: Difficulty; tags: string[]; marks: number
  review: QReview; reviewNote?: string; pools: string[]; author: string; updatedAt: string; source?: 'AI draft'
}
export type Pool = { id: string; name: string; description: string }
export type ExamQ = { qid: string; marks: number; q: BankQuestion }
export type Answer = number[] | string
export type Regrade = { qid: string; reason: string; at: string; status: 'Open' | 'Accepted' | 'Declined'; response?: string }
export type Attempt = {
  id: string; studentId: string; no: number; submittedAt: string
  answers: Record<string, Answer>
  /** null: waiting for manual marking. */
  scores: Record<string, number | null>
  feedback: Record<string, string>; overall: string; regrade?: Regrade
}
export type ResultState = 'Marking' | 'Ready for approval' | 'Approved' | 'Released'
export type Exam = {
  id: string; title: string; classId: string; subject: string; instructions: string
  minutes: number; totalMarks: number; attemptsAllowed: number
  /** yyyy-mm-ddThh:mm */
  opens: string; closes: string
  questions: ExamQ[]; published: boolean; shuffle: boolean
  attempts: Attempt[]; results: ResultState; demo: boolean
}

/* ---------- live classes ---------- */
export type Recording = { id: string; title: string; minutes: number; status: 'Pending review' | 'Approved' | 'Rejected'; shared: boolean }
export type AttendanceEvent = { studentId: string; joined: string; left: string; minutes: number }
export type LiveSession = {
  id: string; title: string; classId: string; subject: string; chapter: string; lesson: string
  date: string; start: string; minutes: number; description: string; reminders: number[]
  provider: 'Demo room' | 'External link'; link: string; cancelled: boolean; ended: boolean
  attendance: AttendanceEvent[]; recordings: Recording[]
}

/* ---------- AI teacher assistant ---------- */
export type AIKind = 'Lesson plan' | 'Questions' | 'Explanation' | 'Resources'
export type AIDraft = { id: string; kind: AIKind; courseId: string; chapterId: string; prompt: string; output: string; questions: BankQuestion[]; sources: string[]; status: 'Draft' | 'Approved' | 'Discarded'; at: string; note?: string }
export type AIReview = 'Needs review' | 'Approved' | 'Escalated' | 'Resolved'
export type AIInteraction = { id: string; at: string; who: string; studentId?: string; classId: string; question: string; answer: string; sources: string[]; flag?: string; status: AIReview; escalation?: { to: string; reason: string; at: string }; resolution?: string }
export type AISettings = { enabled: boolean; studentTutor: boolean; groundedOnly: boolean; reviewAll: boolean; dailyLimit: number }

/* ---------- notifications ---------- */
export type NoteKind = 'submission' | 'exam' | 'live' | 'approval' | 'message' | 'review'
export type Note = { id: string; kind: NoteKind; title: string; detail: string; to: string; at: string; read: boolean }

export type DB = {
  classes: ClassRoom[]
  students: Student[]
  materials: Material[]
  assignments: Assignment[]
  quizzes: Quiz[]
  /** Keyed `${classId}:${yyyy-mm-dd}`, then by student id. */
  attendance: Record<string, Record<string, Mark>>
  timetable: Period[]
  syllabus: Record<string, Chapter[]>
  threads: Thread[]
  activity: Activity[]
  settings: Settings
  courses: Course[]
  audit: AuditRecord[]
  questions: BankQuestion[]
  pools: Pool[]
  exams: Exam[]
  sessions: LiveSession[]
  aiDrafts: AIDraft[]
  aiLog: AIInteraction[]
  ai: AISettings
  notes: Note[]
}
