/** Derived learner analytics. All figures come from the sample (demo) data in the store;
 *  chapter mastery is estimated from test scores until a gradebook API supplies real values. */
import type { DB, Student } from './types'
import { attemptScore, bestAttempts } from './marking'
import { clamp, hash01, sum } from './util'
import { today } from './dates'

export function attendance(db: DB, s: Student) {
  let p = 0, n = 0
  for (const [k, marks] of Object.entries(db.attendance)) {
    if (!k.startsWith(`${s.classId}:`)) continue
    const m = marks[s.id]
    if (!m) continue
    n++; if (m !== 'A') p++
  }
  return n ? Math.round((p / n) * 100) : null
}

/** Chapter-wise progress: chapters taught so far get an estimated mastery from the student's scores. */
export function chapterProgress(db: DB, s: Student) {
  const base = s.tests.length ? sum(s.tests) / s.tests.length : null
  return (db.syllabus[s.classId] ?? []).map(ch => ({
    title: ch.title, state: ch.state,
    mastery: base === null || ch.state === 'todo' ? null : Math.round(clamp(base + (hash01(s.id + ch.title) * 20 - 10) - (ch.state === 'doing' ? 8 : 0), 15, 99)),
  }))
}

export function assignmentHistory(db: DB, s: Student) {
  return db.assignments.filter(a => a.classId === s.classId).map(a => {
    const sub = a.submissions.find(x => x.studentId === s.id)
    const status = sub ? (sub.mark === null ? 'Submitted' : 'Graded') : a.due < today() ? 'Missing' : a.opens > today() ? 'Not open' : 'Not submitted'
    return { a, sub, status }
  })
}

export function examHistory(db: DB, s: Student) {
  return db.exams.filter(e => e.classId === s.classId && e.published).map(e => {
    const best = bestAttempts(e).find(a => a.studentId === s.id)
    const tries = e.attempts.filter(a => a.studentId === s.id).length
    return { e, best, tries, pct: best ? Math.round((attemptScore(best) / (e.totalMarks || 1)) * 100) : null }
  })
}

/** Why a student may need academic support. Empty when nothing stands out. */
export function supportReasons(db: DB, s: Student): string[] {
  const out: string[] = []
  const last = s.tests.at(-1)
  if (last !== undefined && last < 50) out.push(`Latest test ${last}%`)
  if (s.tests.length >= 3 && s.tests.at(-3)! - last! >= 8) out.push(`Down ${s.tests.at(-3)! - last!} points over 3 tests`)
  const att = attendance(db, s)
  if (att !== null && att < 85) out.push(`Attendance ${att}%`)
  const missing = assignmentHistory(db, s).filter(h => h.status === 'Missing').length
  if (missing) out.push(`${missing} missing ${missing === 1 ? 'assignment' : 'assignments'}`)
  const lowExam = examHistory(db, s).find(h => h.pct !== null && h.pct < 40 && h.e.results === 'Released')
  if (lowExam) out.push(`${lowExam.pct}% in ${lowExam.e.title}`)
  return out
}

export const needsSupport = (db: DB, list = db.students) =>
  list.map(s => ({ s, reasons: supportReasons(db, s) })).filter(x => x.reasons.length).sort((a, b) => b.reasons.length - a.reasons.length || (a.s.tests.at(-1) ?? 0) - (b.s.tests.at(-1) ?? 0))

/** Share of syllabus chapters completed in a class (in-progress counts half). */
export function syllabusPct(db: DB, classId: string) {
  const list = db.syllabus[classId] ?? []
  if (!list.length) return 0
  return Math.round((sum(list.map(c => c.state === 'done' ? 1 : c.state === 'doing' ? 0.5 : 0)) / list.length) * 100)
}

/** Submitted share of all assignment work that has opened for the class. */
export function completion(db: DB, classId: string) {
  const size = db.students.filter(s => s.classId === classId).length
  const open = db.assignments.filter(a => a.classId === classId && a.opens <= today())
  const due = open.length * size
  return due ? Math.round((sum(open.map(a => a.submissions.length)) / due) * 100) : null
}

export function examAverage(db: DB, classId: string) {
  const list = db.exams.filter(e => e.classId === classId && e.attempts.length)
  const pcts = list.flatMap(e => bestAttempts(e).map(a => (attemptScore(a) / (e.totalMarks || 1)) * 100))
  return pcts.length ? Math.round(sum(pcts) / pcts.length) : null
}
