/** Content approval, version and audit rules for courses and bank questions.
 *
 *  Front end only: in production the same transitions must be enforced by the LMS API, and the
 *  reviewer actions must be limited to users with a reviewer role. Here the teacher can act as the
 *  reviewer in a clearly labelled demo mode, so the whole workflow can be tried end to end. */
import type { ApprovalStatus, AuditEntity, BankQuestion, Course, CourseContent, DB, NoteKind, QReview, Rights } from './types'
import { stamp } from './dates'
import { uid } from './util'

export const DEMO_REVIEWER = 'Arun V, HOD Physics'
export const APPROVAL_STATUSES: ApprovalStatus[] = ['Draft', 'Submitted', 'Under Review', 'Approved', 'Rejected', 'Changes Requested']
export const STATUS_TONE: Record<ApprovalStatus, 'good' | 'warn' | 'bad' | 'neutral' | 'accent'> = {
  Draft: 'neutral', Submitted: 'accent', 'Under Review': 'accent', Approved: 'good', Rejected: 'bad', 'Changes Requested': 'warn',
}

export function audit(d: DB, by: string, entity: AuditEntity, entityId: string, title: string, action: string, note?: string) {
  d.audit.unshift({ id: uid(), at: stamp(), by, entity, entityId, title, action, ...(note ? { note } : {}) })
}
export function notify(d: DB, kind: NoteKind, title: string, detail: string, to: string) {
  d.notes.unshift({ id: uid(), kind, title, detail, to, at: stamp(), read: false })
}

/* ---------- versions ---------- */
export const snapshot = (c: CourseContent): CourseContent => structuredClone({ title: c.title, description: c.description, chapters: c.chapters })
const lastNo = (c: Course) => Math.max(0, ...c.versions.map(v => v.no))
/** True when the working copy is already saved as a version. */
export const isSaved = (c: Course) => c.versions.some(v => v.no === c.version)
/** Learners in assigned classes only ever receive the approved version, never the working draft. */
export const learnerContent = (c: Course): CourseContent | null => c.liveVersion === null ? null : c.versions.find(v => v.no === c.liveVersion)?.content ?? null

/** Call before changing a course's content. Opens a new working version when the current one is
 *  already saved, and moves an approved course back to Draft (learners keep the approved version). */
export function beginEdit(c: Course, by: string): string | null {
  if (!editable(c)) return 'This course is with the reviewer. Withdraw it from review to make changes.'
  if (isSaved(c)) c.version = lastNo(c) + 1
  if (c.status === 'Approved') { c.status = 'Draft'; c.reviewNote = undefined }
  c.updatedAt = stamp(); c.updatedBy = by
  return null
}
export const editable = (c: Course) => c.status !== 'Submitted' && c.status !== 'Under Review'

export function saveVersion(c: Course, by: string, note: string) {
  const v = { no: c.version, at: stamp(), by, note, content: snapshot(c) }
  const i = c.versions.findIndex(x => x.no === c.version)
  if (i >= 0) c.versions[i] = v; else c.versions.push(v)
}

/** Restores an earlier version as a new version. Returns an error message, or null. */
export function rollback(d: DB, courseId: string, no: number, by: string): string | null {
  const c = d.courses.find(x => x.id === courseId)
  const v = c?.versions.find(x => x.no === no)
  if (!c || !v) return 'That version no longer exists.'
  const err = beginEdit(c, by)
  if (err) return err
  if (isSaved(c)) c.version = lastNo(c) + 1
  Object.assign(c, snapshot(v.content))
  saveVersion(c, by, `Restored from v${no}`)
  audit(d, by, 'Course', c.id, c.title, `Rolled back to v${no}`, `Saved as v${c.version}`)
  return null
}

/* ---------- rights ---------- */
export function rightsErrors(r: Rights): Partial<Record<keyof Rights, string>> {
  const e: Partial<Record<keyof Rights, string>> = {}
  if (!r.owner.trim()) e.owner = 'Name the content owner.'
  if (!r.author.trim()) e.author = 'Name the author.'
  if (!r.copyright.trim()) e.copyright = 'Add the copyright line, for example © 2026 ALS.'
  if (r.licence === 'Licensed third-party' && !r.usage.trim()) e.usage = 'Describe the licence terms for third-party content.'
  return e
}

/* ---------- course approval ---------- */
export type CourseAction = 'submit' | 'withdraw' | 'start-review' | 'approve' | 'reject' | 'request-changes'
const FROM: Record<CourseAction, ApprovalStatus[]> = {
  submit: ['Draft', 'Rejected', 'Changes Requested'],
  withdraw: ['Submitted'],
  'start-review': ['Submitted'],
  approve: ['Submitted', 'Under Review'],
  reject: ['Submitted', 'Under Review'],
  'request-changes': ['Submitted', 'Under Review'],
}
const TO: Record<CourseAction, ApprovalStatus> = { submit: 'Submitted', withdraw: 'Draft', 'start-review': 'Under Review', approve: 'Approved', reject: 'Rejected', 'request-changes': 'Changes Requested' }
const VERB: Record<CourseAction, string> = { submit: 'Submitted for approval', withdraw: 'Withdrawn from review', 'start-review': 'Review started', approve: 'Approved', reject: 'Rejected', 'request-changes': 'Changes requested' }
export const canDo = (c: Course, a: CourseAction) => FROM[a].includes(c.status)

/** What stops a course from being submitted. Empty when it is ready. */
export function submitProblems(c: Course): string[] {
  const out: string[] = []
  if (!c.title.trim()) out.push('Give the course a title.')
  if (!c.chapters.length) out.push('Add at least one chapter.')
  for (const ch of c.chapters) {
    if (!ch.lessons.length) out.push(`Chapter “${ch.title}” has no lessons.`)
    for (const l of ch.lessons) {
      if (!l.resources.length) out.push(`Lesson “${l.title}” has no learning resources.`)
      for (const r of l.resources) if (r.type === 'SCORM' && r.package && r.package.status !== 'ready') out.push(`SCORM package “${r.title}” has not passed validation.`)
    }
  }
  const rights = Object.values(rightsErrors(c.rights))
  if (rights.length) out.push(`Complete content rights: ${rights.join(' ')}`)
  return out
}

/** Applies an approval action. Returns an error message, or null when it was applied. */
export function applyCourse(d: DB, courseId: string, action: CourseAction, by: string, note = ''): string | null {
  const c = d.courses.find(x => x.id === courseId)
  if (!c) return 'This course no longer exists.'
  if (!canDo(c, action)) return `A course that is ${c.status} can't be ${VERB[action].toLowerCase()}.`
  if ((action === 'reject' || action === 'request-changes') && !note.trim()) return action === 'reject' ? 'Give a reason for rejecting.' : 'Say what needs to change.'
  if (action === 'submit') {
    const p = submitProblems(c)
    if (p.length) return p[0]
    if (!isSaved(c)) saveVersion(c, by, note.trim() || 'Submitted for approval')
  }
  if (action === 'approve') {
    if (!isSaved(c)) saveVersion(c, by, 'Approved')
    c.liveVersion = c.version
  }
  c.status = TO[action]
  c.reviewNote = action === 'reject' || action === 'request-changes' ? note.trim() : undefined
  c.updatedAt = stamp()
  audit(d, by, 'Course', c.id, c.title, `${VERB[action]}${action === 'approve' || action === 'submit' ? ` (v${c.version})` : ''}`, note.trim() || undefined)
  if (action === 'approve' || action === 'reject' || action === 'request-changes')
    notify(d, 'approval', `${VERB[action]}: ${c.title}`, note.trim() || (action === 'approve' ? `v${c.version} is now what learners in assigned classes see.` : ''), `/courses/${c.id}`)
  if (action === 'submit') notify(d, 'review', `Course waiting for review: ${c.title}`, `v${c.version} submitted by ${by}`, '/approvals')
  return null
}

/* ---------- question review ---------- */
export type QAction = 'submit' | 'approve' | 'reject'
const QFROM: Record<QAction, QReview[]> = { submit: ['Draft', 'Rejected'], approve: ['In Review'], reject: ['In Review'] }
const QTO: Record<QAction, QReview> = { submit: 'In Review', approve: 'Approved', reject: 'Rejected' }
export const canReview = (q: BankQuestion, a: QAction) => QFROM[a].includes(q.review)

/** Problems that make a question unusable. Empty when it is complete. */
export function questionProblems(q: BankQuestion): string[] {
  const out: string[] = []
  if (!q.text.trim()) out.push('Write the question.')
  if (!q.chapter.trim()) out.push('Map the question to a chapter.')
  if (!(q.marks > 0)) out.push('Give the question at least 1 mark.')
  if (q.type === 'MCQ' || q.type === 'MSQ') {
    if (q.options.length < 2 || q.options.some(o => !o.trim())) out.push('Fill in every option (at least two).')
    if (!q.correct.length) out.push('Mark the correct answer.')
    if (q.type === 'MCQ' && q.correct.length > 1) out.push('A multiple choice question has one correct answer.')
  }
  if (q.type === 'TF' && q.correct.length !== 1) out.push('Choose True or False as the answer.')
  if ((q.type === 'Fill' || q.type === 'Short' || q.type === 'Long') && !q.answerText.trim()) out.push(q.type === 'Fill' ? 'Add at least one accepted answer.' : 'Add a model answer for markers.')
  if (q.type === 'Fill' && !q.text.includes('___')) out.push('Show the blank in the question with ___ (three underscores).')
  return out
}

export function applyQuestion(d: DB, id: string, action: QAction, by: string, note = ''): string | null {
  const q = d.questions.find(x => x.id === id)
  if (!q) return 'This question no longer exists.'
  if (!canReview(q, action)) return `A question that is ${q.review} can't be ${action === 'submit' ? 'submitted' : action + 'd'}.`
  if (action === 'reject' && !note.trim()) return 'Give a reason so the author can fix it.'
  if (action === 'submit') { const p = questionProblems(q); if (p.length) return p[0] }
  q.review = QTO[action]
  q.reviewNote = action === 'reject' ? note.trim() : undefined
  q.updatedAt = stamp()
  const label = q.text.length > 60 ? `${q.text.slice(0, 57)}…` : q.text
  audit(d, by, 'Question', q.id, label, action === 'submit' ? 'Submitted for review' : action === 'approve' ? 'Approved' : 'Rejected', note.trim() || undefined)
  return null
}
