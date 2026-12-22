import { describe, expect, it } from 'vitest'
import { seed } from './seed'
import type { Course, DB } from './types'
import { applyCourse, applyQuestion, beginEdit, canDo, editable, isSaved, learnerContent, rightsErrors, rollback, saveVersion, submitProblems } from './workflow'

const ME = 'Ms. Nandhini', REVIEWER = 'Arun V, HOD Physics'
const course = (d: DB, id: string) => d.courses.find(c => c.id === id)!
const addResource = (c: Course) => c.chapters[0].lessons[0].resources.push({ id: 'r-new', title: 'SI units notes', type: 'PDF', ref: 'SI_units.pdf', size: '400 KB' })

describe('content approval workflow', () => {
  it('blocks submitting a course with a lesson that has no resources', () => {
    const d = seed()
    expect(applyCourse(d, 'c4', 'submit', ME)).toMatch(/no learning resources/)
    expect(course(d, 'c4').status).toBe('Draft')
  })

  it('submits a complete draft, saves it as a version, and records audit + notification', () => {
    const d = seed(), c = course(d, 'c4')
    addResource(c)
    const audits = d.audit.length, notes = d.notes.length
    expect(applyCourse(d, 'c4', 'submit', ME, 'First version')).toBeNull()
    expect(c.status).toBe('Submitted')
    expect(isSaved(c)).toBe(true)
    expect(c.versions.at(-1)).toMatchObject({ no: c.version, note: 'First version', by: ME })
    expect(d.audit.length).toBe(audits + 1)
    expect(d.audit[0]).toMatchObject({ entity: 'Course', entityId: 'c4', action: 'Submitted for approval (v1)' })
    expect(d.notes.length).toBe(notes + 1)
  })

  it('locks editing while the course is with the reviewer, and withdraw unlocks it', () => {
    const d = seed(), c = course(d, 'c2')
    expect(c.status).toBe('Submitted')
    expect(editable(c)).toBe(false)
    expect(beginEdit(c, ME)).toMatch(/Withdraw/)
    expect(applyCourse(d, 'c2', 'withdraw', ME)).toBeNull()
    expect(c.status).toBe('Draft')
    expect(editable(c)).toBe(true)
  })

  it('moves Submitted → Under Review → Approved and makes that version live for learners', () => {
    const d = seed(), c = course(d, 'c2')
    expect(learnerContent(c)).toBeNull()
    expect(applyCourse(d, 'c2', 'start-review', REVIEWER)).toBeNull()
    expect(c.status).toBe('Under Review')
    expect(applyCourse(d, 'c2', 'approve', REVIEWER)).toBeNull()
    expect(c.status).toBe('Approved')
    expect(c.liveVersion).toBe(c.version)
    expect(learnerContent(c)?.title).toBe(c.title)
    expect(d.notes[0]).toMatchObject({ kind: 'approval', read: false })
  })

  it('requires a reason to reject and a note to request changes', () => {
    const d = seed()
    expect(applyCourse(d, 'c2', 'reject', REVIEWER, '  ')).toMatch(/reason/)
    expect(applyCourse(d, 'c2', 'request-changes', REVIEWER)).toMatch(/what needs to change/i)
    expect(applyCourse(d, 'c2', 'reject', REVIEWER, 'Off syllabus')).toBeNull()
    expect(course(d, 'c2')).toMatchObject({ status: 'Rejected', reviewNote: 'Off syllabus' })
  })

  it('refuses transitions that are not allowed from the current status', () => {
    const d = seed()
    expect(canDo(course(d, 'c4'), 'approve')).toBe(false)
    expect(applyCourse(d, 'c4', 'approve', REVIEWER)).toMatch(/can't be approved/)
    expect(applyCourse(d, 'c1', 'withdraw', ME)).toMatch(/Approved/)
    expect(applyCourse(d, 'missing', 'submit', ME)).toMatch(/no longer exists/)
  })

  it('needs third-party licence terms before a course can be resubmitted', () => {
    const d = seed(), c = course(d, 'c3')
    expect(c.status).toBe('Changes Requested')
    expect(rightsErrors(c.rights).usage).toBeTruthy()
    expect(submitProblems(c).join(' ')).toMatch(/licence terms/)
    c.rights.usage = 'Licensed from the publisher for classroom use until 2028.'
    expect(applyCourse(d, 'c3', 'submit', ME)).toBeNull()
    expect(c.reviewNote).toBeUndefined()
  })
})

describe('content version management', () => {
  it('editing an approved course opens a new working version and learners keep the approved one', () => {
    const d = seed(), c = course(d, 'c1')
    const live = structuredClone(learnerContent(c))
    expect(c).toMatchObject({ status: 'Approved', version: 3, liveVersion: 3 })
    expect(beginEdit(c, ME)).toBeNull()
    c.chapters[0].title = 'Changed in draft'
    expect(c).toMatchObject({ status: 'Draft', version: 4, liveVersion: 3 })
    expect(isSaved(c)).toBe(false)
    expect(learnerContent(c)).toEqual(live)
  })

  it('only opens one new version for several edits in a row', () => {
    const d = seed(), c = course(d, 'c1')
    beginEdit(c, ME); beginEdit(c, ME)
    expect(c.version).toBe(4)
    saveVersion(c, ME, 'Checkpoint')
    beginEdit(c, ME)
    expect(c.version).toBe(5)
  })

  it('rolls back by restoring an earlier version as a new version, with an audit record', () => {
    const d = seed(), c = course(d, 'c1')
    const v1 = c.versions.find(v => v.no === 1)!.content
    expect(rollback(d, 'c1', 1, ME)).toBeNull()
    expect(c.version).toBe(4)
    expect(c.chapters).toEqual(v1.chapters)
    expect(c.versions.find(v => v.no === 4)?.note).toBe('Restored from v1')
    expect(c.liveVersion).toBe(3)
    expect(c.status).toBe('Draft')
    expect(d.audit[0]).toMatchObject({ entityId: 'c1', action: 'Rolled back to v1' })
    expect(c.versions.map(v => v.no)).toEqual([1, 2, 3, 4])
  })

  it('refuses to roll back to a missing version or while under review', () => {
    const d = seed()
    expect(rollback(d, 'c1', 9, ME)).toMatch(/no longer exists/)
    expect(rollback(d, 'c2', 1, ME)).toMatch(/Withdraw/)
  })

  it('records who saved a version and when', () => {
    const d = seed(), c = course(d, 'c4')
    saveVersion(c, ME, 'Outline only')
    expect(c.versions[0]).toMatchObject({ no: 1, by: ME, note: 'Outline only', at: '2026-11-26T10:40' })
  })
})

describe('question review workflow', () => {
  it('only lets complete questions into review, then approve or reject with a reason', () => {
    const d = seed()
    const q = d.questions.find(x => x.id === 'qb17')!
    expect(q.review).toBe('Draft')
    q.answerText = ''
    expect(applyQuestion(d, 'qb17', 'submit', ME)).toMatch(/model answer/)
    q.answerText = 'Free electrons redistribute until E = 0 inside.'
    expect(applyQuestion(d, 'qb17', 'submit', ME)).toBeNull()
    expect(q.review).toBe('In Review')
    expect(applyQuestion(d, 'qb17', 'reject', REVIEWER)).toMatch(/reason/)
    expect(applyQuestion(d, 'qb17', 'approve', REVIEWER)).toBeNull()
    expect(q.review).toBe('Approved')
    expect(applyQuestion(d, 'qb17', 'approve', REVIEWER)).toMatch(/can't/)
  })
})
