import { describe, expect, it } from 'vitest'
import { seed } from './seed'
import type { DB, Exam } from './types'
import { attemptScore, autoScore, bestAttempts, examUnmarked, paperTotal, phase, publishProblems, questionStats, summary, syncResults } from './marking'
import { migrate } from './migrate'

const q = (d: DB, id: string) => d.questions.find(x => x.id === id)!
const NOW = '2026-11-26T10:40'
function exam(d: DB, ids: string[], p: Partial<Exam> = {}): Exam {
  const questions = ids.map(id => ({ qid: id, marks: q(d, id).marks, q: structuredClone(q(d, id)) }))
  return { id: 't', title: 'Test', classId: '12-a', subject: 'Physics', instructions: '', minutes: 30, totalMarks: questions.reduce((n, x) => n + x.marks, 0), attemptsAllowed: 1, opens: '2026-11-30T09:00', closes: '2026-11-30T10:00', questions, published: false, shuffle: false, attempts: [], results: 'Marking', demo: false, ...p }
}

describe('automatic marking of objective questions', () => {
  const d = seed()
  it('marks multiple choice and true/false against the key', () => {
    expect(autoScore(q(d, 'qb2'), 1, [2])).toBe(1)
    expect(autoScore(q(d, 'qb2'), 1, [0])).toBe(0)
    expect(autoScore(q(d, 'qb4'), 1, [1])).toBe(1)
  })
  it('marks multiple select all-or-nothing, ignoring order and repeats', () => {
    expect(autoScore(q(d, 'qb3'), 2, [2, 0, 1])).toBe(2)
    expect(autoScore(q(d, 'qb3'), 2, [0, 1, 1, 2])).toBe(2)
    expect(autoScore(q(d, 'qb3'), 2, [0, 1])).toBe(0)
    expect(autoScore(q(d, 'qb3'), 2, [0, 1, 2, 3])).toBe(0)
  })
  it('accepts any listed fill-in answer, ignoring case, spacing and a final full stop', () => {
    expect(autoScore(q(d, 'qb16'), 1, ' Zero. ')).toBe(1)
    expect(autoScore(q(d, 'qb16'), 1, '0')).toBe(1)
    expect(autoScore(q(d, 'qb22'), 1, 'OHM   METRE')).toBe(1)
    expect(autoScore(q(d, 'qb16'), 1, 'one')).toBe(0)
  })
  it('scores blank answers 0 and leaves written answers for the teacher', () => {
    expect(autoScore(q(d, 'qb2'), 1, [])).toBe(0)
    expect(autoScore(q(d, 'qb5'), 1, undefined)).toBe(0)
    expect(autoScore(q(d, 'qb6'), 3, 'Flux equals charge over epsilon')).toBeNull()
    expect(autoScore(q(d, 'qb7'), 5, '   ')).toBe(0)
  })
})

describe('exam publishing rules', () => {
  it('accepts a complete exam with approved questions and a matching total', () => {
    const d = seed()
    expect(publishProblems(exam(d, ['qb1', 'qb2', 'qb6']), NOW)).toEqual([])
  })
  it('reports empty papers, total mismatches, short windows and unapproved questions', () => {
    const d = seed()
    expect(publishProblems(exam(d, []), NOW).join(' ')).toMatch(/Add questions/)
    expect(publishProblems(exam(d, ['qb1'], { totalMarks: 10 }), NOW).join(' ')).toMatch(/adds up to 1 marks/)
    expect(publishProblems(exam(d, ['qb1'], { minutes: 90 }), NOW).join(' ')).toMatch(/shorter than the 90-minute/)
    expect(publishProblems(exam(d, ['qb1'], { closes: '2026-11-30T08:00' }), NOW).join(' ')).toMatch(/close after it opens/)
    expect(publishProblems(exam(d, ['qb10']), NOW).join(' ')).toMatch(/Only approved/)
  })
  it('works out the exam phase from the publish state and window', () => {
    const d = seed(), e = exam(d, ['qb1'])
    expect(phase(e, NOW)).toBe('Draft')
    e.published = true
    expect(phase(e, NOW)).toBe('Scheduled')
    expect(phase(e, '2026-11-30T09:30')).toBe('Open')
    expect(phase(e, '2026-11-30T10:00')).toBe('Closed')
  })
})

describe('manual marking and results', () => {
  it('the seeded unit test has descriptive answers waiting for manual marking', () => {
    const e = seed().exams.find(x => x.id === 'e1')!
    expect(e.results).toBe('Marking')
    expect(examUnmarked(e)).toBeGreaterThan(0)
    const objective = e.questions.filter(x => x.q.type !== 'Short' && x.q.type !== 'Long')
    for (const a of e.attempts) for (const x of objective) expect(a.scores[x.qid]).not.toBeNull()
  })
  it('becomes ready for approval when the last answer is marked, and goes back if a mark is cleared', () => {
    const e = seed().exams.find(x => x.id === 'e1')!
    for (const a of e.attempts) for (const k of Object.keys(a.scores)) if (a.scores[k] === null) a.scores[k] = 1
    syncResults(e)
    expect(e.results).toBe('Ready for approval')
    e.attempts[0].scores[e.questions.at(-1)!.qid] = null
    syncResults(e)
    expect(e.results).toBe('Marking')
  })
  it('keeps released results released when marks change after a regrade', () => {
    const e = seed().exams.find(x => x.id === 'e2')!
    expect(e.results).toBe('Released')
    e.attempts[3].scores.qb12 = null
    syncResults(e)
    expect(e.results).toBe('Released')
  })
  it('counts the best attempt per student and analyses each question', () => {
    const d = seed(), e = exam(d, ['qb1', 'qb2'], { attemptsAllowed: 2 })
    const at = (id: string, sid: string, a1: number[], a2: number[]) => ({ id, studentId: sid, no: 1, submittedAt: NOW, answers: { qb1: a1, qb2: a2 }, scores: { qb1: autoScore(q(d, 'qb1'), 1, a1), qb2: autoScore(q(d, 'qb2'), 1, a2) }, feedback: {}, overall: '' })
    e.attempts = [at('a', 's1', [1], [0]), at('b', 's1', [0], [2]), at('c', 's2', [0], [1])]
    expect(paperTotal(e)).toBe(2)
    expect(bestAttempts(e).map(a => [a.studentId, attemptScore(a)])).toEqual([['s1', 2], ['s2', 1]])
    expect(summary(e)).toMatchObject({ students: 2, average: 75, highest: 100, lowest: 50, passRate: 100 })
    const [s1, s2] = questionStats(e)
    expect(s1).toMatchObject({ answered: 2, avgPct: 100, fullPct: 100 })
    expect(s2).toMatchObject({ avgPct: 50 })
    expect(s2.options).toEqual([0, 1, 1, 0])
  })
})

describe('saved data from an earlier version', () => {
  it('keeps the teacher’s changes and adds the new Phase 1 data and settings', () => {
    const fresh = seed()
    const old = { classes: fresh.classes, students: fresh.students.slice(0, 3), settings: { name: 'Mr. Ravi', email: 'r@example.org', theme: 'dark', notify: { submissions: false, messages: true, attendance: true } } } as unknown as Partial<DB>
    const d = migrate(old, fresh)
    expect(d.students).toHaveLength(3)
    expect(d.settings).toMatchObject({ name: 'Mr. Ravi', theme: 'dark', guideDone: false })
    expect(d.settings.notify).toMatchObject({ submissions: false, exams: true, approvals: true })
    expect(d.courses.length).toBeGreaterThan(0)
    expect(d.ai.enabled).toBe(true)
  })
})

