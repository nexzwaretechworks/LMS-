/** Exam paper rules, automatic marking of objective questions, and result statistics. */
import type { Answer, Attempt, BankQuestion, Exam, QType } from './types'
import { sum } from './util'

export const QTYPE_LABEL: Record<QType, string> = { MCQ: 'Multiple choice', MSQ: 'Multiple select', TF: 'True / False', Fill: 'Fill in the blank', Short: 'Short answer', Long: 'Long answer' }
export const DEFAULT_MARKS: Record<QType, number> = { MCQ: 1, MSQ: 2, TF: 1, Fill: 1, Short: 3, Long: 5 }
export const isObjective = (t: QType) => t !== 'Short' && t !== 'Long'

const norm = (s: string) => s.toLowerCase().normalize('NFKC').replace(/\s+/g, ' ').trim().replace(/[.。]$/, '').trim()
export const acceptedAnswers = (q: BankQuestion) => q.answerText.split('|').map(norm).filter(Boolean)

/** Marks for one answer, or null when it needs a teacher (short and long answers).
 *  Multiple select is all-or-nothing: every correct option and no wrong one. A blank answer scores 0. */
export function autoScore(q: BankQuestion, marks: number, a: Answer | undefined): number | null {
  const blank = a === undefined || (Array.isArray(a) ? a.length === 0 : !a.trim())
  if (!isObjective(q.type)) return blank ? 0 : null
  if (blank) return 0
  if (q.type === 'Fill') return typeof a === 'string' && acceptedAnswers(q).includes(norm(a)) ? marks : 0
  if (!Array.isArray(a)) return 0
  const want = [...q.correct].sort().join(','), got = [...new Set(a)].sort().join(',')
  return want === got ? marks : 0
}

export const paperTotal = (e: Exam) => sum(e.questions.map(x => x.marks))
export const attemptScore = (a: Attempt) => sum(Object.values(a.scores).filter((v): v is number => v !== null))
export const unmarked = (a: Attempt) => Object.values(a.scores).filter(v => v === null).length
export const examUnmarked = (e: Exam) => sum(e.attempts.map(unmarked))

export type Phase = 'Draft' | 'Scheduled' | 'Open' | 'Closed'
export function phase(e: Exam, nowStamp: string): Phase {
  if (!e.published) return 'Draft'
  if (nowStamp < e.opens) return 'Scheduled'
  if (nowStamp < e.closes) return 'Open'
  return 'Closed'
}
const minsBetween = (a: string, b: string) => (new Date(b).getTime() - new Date(a).getTime()) / 60000

/** What stops an exam from being published. Empty when it can be published. */
export function publishProblems(e: Exam, nowStamp: string): string[] {
  const out: string[] = []
  if (!e.title.trim()) out.push('Give the exam a title.')
  if (!e.questions.length) out.push('Add questions to the paper.')
  const total = paperTotal(e)
  if (e.questions.length && total !== e.totalMarks) out.push(`The paper adds up to ${total} marks but the exam is set to ${e.totalMarks}. Adjust question marks or the total.`)
  if (!(e.minutes >= 5)) out.push('Set a duration of at least 5 minutes.')
  if (!(e.attemptsAllowed >= 1)) out.push('Allow at least one attempt.')
  if (!e.opens || !e.closes || e.closes <= e.opens) out.push('The exam must close after it opens.')
  else if (minsBetween(e.opens, e.closes) < e.minutes) out.push(`The window from opening to closing is shorter than the ${e.minutes}-minute duration.`)
  if (e.closes && e.closes <= nowStamp && !e.attempts.length) out.push('The closing time has already passed. Choose a later window.')
  if (e.questions.some(x => x.q.review !== 'Approved')) out.push('Only approved questions can be published. Remove or approve the others first.')
  return out
}

/** The best attempt per student: the one that counts for results. */
export function bestAttempts(e: Exam): Attempt[] {
  const by = new Map<string, Attempt>()
  for (const a of e.attempts) { const b = by.get(a.studentId); if (!b || attemptScore(a) > attemptScore(b)) by.set(a.studentId, a) }
  return [...by.values()]
}

export function summary(e: Exam) {
  const list = bestAttempts(e), total = e.totalMarks || paperTotal(e) || 1
  const pct = list.map(a => (attemptScore(a) / total) * 100)
  return {
    students: list.length,
    average: pct.length ? Math.round(sum(pct) / pct.length) : null,
    highest: pct.length ? Math.round(Math.max(...pct)) : null,
    lowest: pct.length ? Math.round(Math.min(...pct)) : null,
    passRate: pct.length ? Math.round((pct.filter(p => p >= 40).length / pct.length) * 100) : null,
    bands: [pct.filter(p => p >= 75).length, pct.filter(p => p >= 50 && p < 75).length, pct.filter(p => p < 50).length],
  }
}

/** Per-question performance: average marks as a share of the question's marks, and how often it was fully right. */
export function questionStats(e: Exam) {
  const list = bestAttempts(e)
  return e.questions.map(x => {
    const scored = list.map(a => a.scores[x.qid]).filter((v): v is number => v !== null && v !== undefined)
    const answered = list.filter(a => { const v = a.answers[x.qid]; return v !== undefined && (Array.isArray(v) ? v.length > 0 : v.trim() !== '') }).length
    const options = x.q.type === 'MCQ' || x.q.type === 'TF' || x.q.type === 'MSQ'
      ? x.q.options.map((_, i) => list.filter(a => { const v = a.answers[x.qid]; return Array.isArray(v) && v.includes(i) }).length)
      : null
    return {
      qid: x.qid, q: x.q, marks: x.marks, answered, marked: scored.length,
      avgPct: scored.length ? Math.round((sum(scored) / (scored.length * x.marks)) * 100) : null,
      fullPct: scored.length ? Math.round((scored.filter(v => v === x.marks).length / scored.length) * 100) : null,
      options,
    }
  })
}

/** Moves results forward once marking finishes, or back to marking if a mark is cleared. */
export function syncResults(e: Exam) {
  const left = examUnmarked(e)
  if (left && e.results !== 'Released') e.results = 'Marking'
  else if (!left && e.results === 'Marking' && e.attempts.length) e.results = 'Ready for approval'
}

export const answerText = (q: BankQuestion, a: Answer | undefined) => {
  if (a === undefined || (Array.isArray(a) && !a.length) || a === '') return 'No answer'
  if (Array.isArray(a)) return a.map(i => q.options[i] ?? '?').join('; ')
  return a
}
export const keyText = (q: BankQuestion) => isObjective(q.type) && q.type !== 'Fill' ? q.correct.map(i => q.options[i]).join('; ') : q.answerText.split('|')[0]
