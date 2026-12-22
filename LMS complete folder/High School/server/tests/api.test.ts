import assert from 'node:assert/strict';
import { after, describe, test } from 'node:test';
import { PASSWORD, PNG, Person, config, finish, makePdf, outside, runJobs, signIn, sql } from './helper';

after(finish);

const kavin = await signIn('LU10-045'), divya = await signIn('LU10-046'), meera = await signIn('LU09-032');
const priya = await signIn('T-PRIYA'), arun = await signIn('T-ARUN');
const otherKavin = await signIn('LU10-045', 'other'), otherPriya = await signIn('T-PRIYA', 'other');
const me = (p = kavin) => p.ok('GET', '/me');
const notes = async (p = kavin): Promise<string[]> => (await p.ok('GET', '/notifications')).items.map((n: any) => n.title);
const staff = await priya.ok('GET', '/teach/me');
const maths10 = staff.teaching.find((t: any) => t.grade === 10 && t.code === 'maths'), maths9 = staff.teaching.find((t: any) => t.grade === 9 && t.code === 'maths');
const chapter = (n: number, t = maths10) => staff.chapters.find((c: any) => c.subject_id === t.subject_id && c.n === n).id;
const soon = (min: number) => new Date(Date.now() + min * 60_000).toISOString();
const uid = async (login: string) => (await sql(`select u.id from users u join tenants t on t.id = u.tenant_id where t.slug = 'demo' and login_id = $1`, [login]))[0].id;

describe('Login and security', () => {
  test('a wrong password and an unknown ID get the same reply', async () => {
    const p = new Person();
    assert.deepEqual(await p.fails(401, 'POST', '/auth/login', { login: 'LU10-045', password: 'wrong' }), await p.fails(401, 'POST', '/auth/login', { login: 'NOBODY', password: 'wrong' }));
  });
  test('repeated wrong passwords are blocked, for real and unknown IDs alike', async () => {
    for (const login of ['LU09-032', 'GHOST']) {
      const p = new Person();
      for (let i = 0; i < 6; i++) await p.fails(401, 'POST', '/auth/login', { login, password: 'wrong' });
      await p.fails(429, 'POST', '/auth/login', { login, password: PASSWORD });
    }
    await sql(`delete from rate_limits`);
  });
  test('the dashboard opens without a login only for the student named in the settings', async () => {
    const p = new Person();
    config.openStudent = '';
    assert.equal((await p.fails(404, 'POST', '/auth/open')).code, 'login_needed');
    for (const id of ['T-PRIYA', 'NOBODY']) { config.openStudent = id; await p.fails(503, 'POST', '/auth/open'); }
    assert.equal(p.cookie, '');
    config.openStudent = 'LU10-045';
    await p.ok('POST', '/auth/open');
    config.openStudent = '';
    assert.equal((await p.ok('GET', '/auth/me')).loginId, 'LU10-045');
    await p.ok('GET', '/me');
    await p.fails(403, 'GET', '/teach/me');
  });
  test('nothing works without signing in', async () => {
    const p = new Person();
    for (const u of ['/me', '/bookmarks', '/history', '/attempts', '/notifications', '/lumi', '/teach/me', '/teach/questions', '/auth/me']) await p.fails(401, 'GET', u);
  });
  test('students cannot use any teacher route, and teachers cannot act as students', async () => {
    for (const u of ['/teach/me', '/teach/questions', '/teach/exams', '/teach/assignments', '/teach/live', '/teach/students', '/teach/lumi', '/teach/materials']) await kavin.fails(403, 'GET', u);
    await kavin.fails(403, 'POST', '/teach/questions', {});
    await priya.fails(403, 'GET', '/me');
  });
  test('the session cookie is hidden from scripts and is useless after logout', async () => {
    const p = new Person();
    const r = await p.call('POST', '/auth/login', { login: 'lu10-045', password: PASSWORD });
    assert.match(r.headers.get('set-cookie')!, /HttpOnly/);
    assert.match(r.headers.get('set-cookie')!, /SameSite=Lax/);
    const old = p.cookie;
    await p.ok('POST', '/auth/logout');
    p.cookie = old;
    await p.fails(401, 'GET', '/me');
    const stored = await sql('select token_hash from sessions');
    assert.ok(!stored.some((s) => old.includes(s.token_hash)), 'the token itself is not stored');
  });
  test('idle and expired sessions stop working', async () => {
    const p = await signIn('LU10-046');
    await sql(`update sessions set last_seen = now() - interval '1 day' where token_hash = encode(sha256($1::bytea), 'hex')`, [p.cookie.split('=')[1]]);
    await p.fails(401, 'GET', '/me');
  });
  test('requests from another website are refused', async () => {
    await kavin.fails(403, 'POST', '/lumi/clear', {}, { 'x-lms': '' });
    await kavin.fails(403, 'POST', '/lumi/clear', {}, { origin: 'https://evil.example' });
  });
  test('a first password must be changed, weak ones are refused, and other devices are signed out', async () => {
    const id = await uid('LU09-032');
    const temp = (await priya.ok('POST', `/teach/students/${id}/reset-password`)).password;
    await meera.fails(401, 'GET', '/me');
    const p = new Person();
    assert.equal((await p.ok('POST', '/auth/login', { login: 'LU09-032', password: temp })).mustChange, true);
    assert.equal((await p.fails(403, 'GET', '/me')).code, 'must_change');
    await p.fails(400, 'POST', '/auth/password', { current: temp, next: 'short' });
    await p.fails(400, 'POST', '/auth/password', { current: temp, next: 'password12345' });
    await p.fails(400, 'POST', '/auth/password', { current: 'nope', next: PASSWORD });
    await p.ok('POST', '/auth/password', { current: temp, next: PASSWORD });
    await p.ok('GET', '/me');
    meera.cookie = p.cookie;
  });
  test('a reset link is emailed, works once, and the reply never shows whether an account exists', async () => {
    await sql(`update users set email = 'divya@lms.test' where login_id = 'LU10-046'`);
    const p = new Person();
    assert.deepEqual(await p.ok('POST', '/auth/reset-request', { login: 'divya@lms.test' }), await p.ok('POST', '/auth/reset-request', { login: 'nobody@lms.test' }));
    for (let i = 0; i < 40 && !outside.mail.length; i++) await new Promise((r) => setTimeout(r, 50));
    assert.equal(outside.mail.length, 1);
    const token = outside.mail[0].replace(/=\r\n/g, '').match(/token=(?:3D)?([\w-]{43})/)![1];
    await p.fails(400, 'POST', '/auth/reset', { token: 'x'.repeat(43), password: PASSWORD });
    await p.ok('POST', '/auth/reset', { token, password: PASSWORD });
    await p.fails(400, 'POST', '/auth/reset', { token, password: PASSWORD });
    divya.cookie = (await signIn('LU10-046')).cookie;
  });
  test('the app account cannot read across schools even with a query that forgets the school', async () => {
    const { inSchool } = await import('../db');
    const [{ id }] = await sql(`select id from tenants where slug = 'other'`);
    const names = await inSchool(id, (db) => db.all('select name from users'));
    assert.deepEqual(names.map((n: any) => n.name).sort(), ['Other Student', 'Other Teacher']);
    await assert.rejects(inSchool(id, (db) => db.one(`insert into classes (tenant_id, grade, section) select id, 9, 'Z' from tenants where slug = 'demo'`)), /row-level security/);
    await assert.rejects(inSchool(id, (db) => db.one('delete from audit_log')), /permission denied/);
  });
});

describe('Content, progress and bookmarks', () => {
  test('the student page data never contains answers or meeting links', async () => {
    const text = JSON.stringify(await me());
    assert.ok(!/"answer"|"why"|"guide"|join_url|password/.test(text));
  });
  const find = (d: any, kind: string, n: number, s = 'maths') => d.resources.find((r: any) => r.kind === kind && r.n === n && r.code === s);

  test('lesson pages are tracked one by one', async () => {
    const r = find(await me(), 'lesson', 1);
    assert.equal((await kavin.ok('POST', `/resources/${r.id}/progress`, { position: 0, seen: [[0, 1]] })).pct, 33);
    assert.equal((await kavin.ok('POST', `/resources/${r.id}/progress`, { position: 0, seen: [[0, 1]] })).pct, 33);
    assert.equal((await kavin.ok('POST', `/resources/${r.id}/progress`, { position: 2, seen: [[1, 2], [2, 3]] })).completed, true);
    assert.equal((await me()).chapters['maths-1'].theory, 1);
  });
  test('jumping to the end of a video does not count as watching it', async () => {
    const r = find(await me(), 'video', 1);
    assert.equal((await kavin.ok('POST', `/resources/${r.id}/progress`, { position: r.units, seen: [] })).pct, 0);
    assert.equal((await kavin.ok('POST', `/resources/${r.id}/progress`, { position: r.units, seen: [[0, r.units]] })).pct, 0, 'a whole video in no time is refused');
    await sql(`update resource_progress set updated_at = now() - interval '5 minutes'`);
    assert.equal((await kavin.ok('POST', `/resources/${r.id}/progress`, { position: r.units, seen: [[0, r.units]] })).completed, true);
  });
  test('bookmarks save, list, remove, and stay private', async () => {
    const r = find(await me(), 'lesson', 1);
    await kavin.ok('PUT', `/bookmarks/${r.id}`);
    await kavin.ok('PUT', `/bookmarks/${r.id}`);
    assert.deepEqual((await kavin.ok('GET', '/bookmarks')).map((b: any) => b.id), [r.id]);
    assert.equal((await divya.ok('GET', '/bookmarks')).length, 0);
    await meera.fails(404, 'PUT', `/bookmarks/${r.id}`);
    await otherKavin.fails(404, 'PUT', `/bookmarks/${r.id}`);
    await otherKavin.fails(404, 'POST', `/resources/${r.id}/progress`, { position: 0, seen: [[0, 1]] });
    await kavin.ok('DELETE', `/bookmarks/${r.id}`);
    assert.equal((await kavin.ok('GET', '/bookmarks')).length, 0);
    await kavin.ok('PUT', `/bookmarks/${r.id}`);
  });
  test('notes are saved per real chapter only', async () => {
    await kavin.ok('PUT', '/notes', { subject: 'maths', n: 3, body: 'Remember: parallel lines' });
    await kavin.fails(404, 'PUT', '/notes', { subject: 'maths', n: 99, body: 'x' });
    assert.equal((await me()).notes['maths-3'], 'Remember: parallel lines');
  });
  test('opening a chapter with no content does not mark it as started', async () => {
    await kavin.ok('PUT', '/visits', { subject: 'maths', n: 9, path: '/learning/maths/9' });
    assert.equal((await me()).chapters['maths-9'].started, false);
  });
  test('a finished chapter gives its points once', async () => {
    for (const q of await kavin.ok('GET', '/practice/chapter/maths/1')) {
      const [{ body }] = await sql('select body from questions where id = $1', [q.id]);
      const wrong = await kavin.ok('POST', '/practice/answer', { question: q.id, value: (body.answer + 1) % 4 });
      assert.deepEqual(wrong, { right: false });
      assert.equal((await kavin.ok('POST', '/practice/answer', { question: q.id, value: body.answer })).right, true);
    }
    const c = (await me()).chapters['maths-1'];
    assert.deepEqual([c.theory, c.video, c.practice, c.test, c.completed, c.pct], [1, 1, 1, 0, false, 75]);
    const { id } = await kavin.ok('POST', `/exams/${c.testId}/attempts`);
    const a = await kavin.ok('GET', `/attempts/${id}`);
    for (const q of a.questions) {
      const [{ body }] = await sql('select body from exam_questions where id = $1', [q.id]);
      await kavin.ok('PUT', `/attempts/${id}/answers`, { answers: [{ question: q.id, value: body.answer, flagged: false, seq: 1 }] });
    }
    await kavin.ok('POST', `/attempts/${id}/submit`);
    const d = await me();
    assert.equal(d.chapters['maths-1'].completed, true);
    assert.equal(d.points, 100);
    assert.equal(d.streak, 1);
    assert.equal(d.tests[0].score, 100);
    assert.equal(d.badges.crown, true);
    assert.equal(d.badges.star, false);
  });
  test('a PDF goes live only after another teacher approves it, then tracks pages', async () => {
    const pdf = makePdf(['Formula sheet about photosynthesis', 'Chlorophyll absorbs light', 'End']);
    const url = `/teach/materials?chapter=${chapter(3)}&title=${encodeURIComponent('Worked examples')}&name=sheet.pdf`;
    await priya.fails(415, 'POST', url, Buffer.from('MZ this is a program, not a PDF'));
    await priya.fails(422, 'POST', url, Buffer.from('%PDF-1.4 but broken inside'));
    const { id } = await priya.ok('POST', url, pdf);
    assert.equal((await me()).resources.some((r: any) => r.id === id), false);
    const [{ file_id }] = await sql('select file_id from resources where id = $1', [id]);
    await kavin.fails(404, 'GET', `/files/${file_id}`);
    assert.equal((await priya.fails(403, 'POST', `/teach/materials/${id}/review`, { action: 'approve' })).code, 'own_work');
    await arun.ok('POST', `/teach/materials/${id}/review`, { action: 'approve' });
    const r = (await me()).resources.find((x: any) => x.id === id);
    assert.equal(r.units, 3);
    assert.deepEqual(await kavin.ok('GET', `/files/${file_id}`), pdf);
    await meera.fails(404, 'GET', `/files/${file_id}`);
    await otherKavin.fails(404, 'GET', `/files/${file_id}`);
    assert.equal((await kavin.ok('POST', `/resources/${id}/progress`, { position: 2, seen: [[0, 1], [1, 2]] })).pct, 66);
    assert.equal((await kavin.ok('GET', '/history'))[0].result, '2 of 3 pages');
    assert.equal((await sql('select count(*)::int as n from chunks where resource_id = $1', [id]))[0].n, 3);
    await arun.ok('POST', `/teach/materials/${id}/review`, { action: 'withdraw' });
    await kavin.fails(404, 'GET', `/files/${file_id}`);
    assert.equal((await sql('select count(*)::int as n from chunks where resource_id = $1', [id]))[0].n, 0);
  });
});

const question = (over: any = {}) => ({ chapterId: chapter(3), type: 'single', category: 'Concept', difficulty: 'easy', marks: 2, useIn: 'both', body: { text: `Question ${Math.random()}`, options: ['A', 'B', 'C'], answer: 1, why: 'Because B.' }, ...over });
async function approved(over: any = {}) {
  const { id } = await priya.ok('POST', '/teach/questions', question(over));
  await priya.ok('POST', `/teach/questions/${id}/review`, { action: 'send' });
  await arun.ok('POST', `/teach/questions/${id}/review`, { action: 'approve' });
  return id as string;
}

describe('Question bank and practice', () => {
  test('unusable questions are refused with a clear reason', async () => {
    const bad = async (over: any) => (await priya.fails(400, 'POST', '/teach/questions', question(over))).error;
    assert.equal(await bad({ body: { text: 'Q', options: ['A', 'B'], answer: 5 } }), 'Mark the correct answer.');
    assert.equal(await bad({ body: { text: 'Q', options: ['A', 'A'], answer: 0 } }), 'Two options are the same.');
    assert.equal(await bad({ type: 'number', body: { text: 'Q' } }), 'Enter the correct number.');
    assert.equal(await bad({ type: 'written', body: { text: 'Q' } }), 'Add a marking guide.');
    assert.equal(await bad({ body: { text: ' ', options: ['A', 'B'], answer: 0 } }), 'Write the question.');
  });
  test('teachers reach only their own subjects and school', async () => {
    const science9 = (await sql(`select c.id from chapters c join subjects s on s.id = c.subject_id join tenants t on t.id = s.tenant_id where s.grade = 9 and s.code = 'science' and c.n = 1 and t.slug = 'demo'`))[0].id;
    await priya.fails(403, 'POST', '/teach/questions', question({ chapterId: science9 }));
    await otherPriya.fails(404, 'POST', '/teach/questions', question());
    const { id } = await priya.ok('POST', '/teach/questions', question());
    await otherPriya.fails(404, 'POST', `/teach/questions/${id}/review`, { action: 'send' });
  });
  test('approval needs a second teacher, duplicates are caught, and a change needs approval again', async () => {
    const q = question();
    const { id } = await priya.ok('POST', '/teach/questions', q);
    await priya.fails(409, 'POST', '/teach/questions', q);
    await priya.ok('POST', `/teach/questions/${id}/review`, { action: 'send' });
    await priya.fails(403, 'POST', `/teach/questions/${id}/review`, { action: 'approve' });
    await arun.fails(400, 'POST', `/teach/questions/${id}/review`, { action: 'return' });
    await arun.ok('POST', `/teach/questions/${id}/review`, { action: 'approve' });
    await priya.ok('PUT', `/teach/questions/${id}`, { ...q, difficulty: 'hard' });
    const saved = (await priya.ok('GET', '/teach/questions')).find((x: any) => x.id === id);
    assert.deepEqual([saved.status, saved.version, saved.difficulty], ['draft', 2, 'hard']);
  });
  test('practice sets use approved practice questions, reveal answers only after answering, and count the first answer', async () => {
    await approved({ difficulty: 'hard', useIn: 'exam' });
    const hard = await approved({ difficulty: 'hard' });
    const set = await kavin.ok('POST', '/practice/sets', { subject: 'maths', n: 3, difficulty: 'hard', count: 10 });
    assert.deepEqual(set.questions.map((q: any) => q.id), [hard]);
    assert.ok(!('body' in set.questions[0]) && !('answer' in set.questions[0]));
    await divya.fails(404, 'POST', `/practice/sets/${set.id}/answers`, { question: hard, value: 1 });
    const first = await kavin.ok('POST', `/practice/sets/${set.id}/answers`, { question: hard, value: 0 });
    assert.deepEqual(first, { right: false, answer: 'B', why: 'Because B.' });
    assert.equal((await kavin.ok('POST', `/practice/sets/${set.id}/answers`, { question: hard, value: 1 })).right, false);
    await kavin.fails(404, 'POST', '/practice/sets', { subject: 'maths', n: 14, difficulty: null, count: 5 });
  });
});

describe('Exams', () => {
  const exam = (questions: any[], over: any = {}) => ({ kind: 'exam', title: 'Maths – Term 1 Exam', subjectId: maths10.subject_id, chapterId: null, instructions: '', opens: soon(-1), closes: soon(120), minutes: 60, attempts: 1, passMark: 60, shuffle: true, release: 'manual', certificate: true, classes: [maths10.class_id], questions, ...over });
  let eid = '', aid = '', qs: any[] = [];
  const save = (p: Person, id: string, answers: any[]) => p.call('PUT', `/attempts/${id}/answers`, { answers });

  test('building and publishing', async () => {
    const ids = [
      await approved(), await approved({ type: 'multi', body: { text: 'Pick two', options: ['A', 'B', 'C'], answer: [0, 2], why: '' } }),
      await approved({ type: 'number', body: { text: 'A third?', answer: 0.33, tolerance: 0.01, why: '' } }), await approved({ type: 'written', marks: 4, body: { text: 'Explain', why: '', guide: 'Secret guide' } }),
    ];
    const list = ids.map((id, i) => ({ id, marks: i === 3 ? 4 : 2 }));
    const draft = (await priya.ok('POST', '/teach/questions', question())).id;
    await priya.fails(400, 'POST', '/teach/exams', exam([{ id: draft, marks: 1 }]));
    await priya.fails(400, 'POST', '/teach/exams', exam([list[0], list[0]]));
    await priya.fails(403, 'POST', '/teach/exams', exam(list, { classes: [maths9.class_id] }));
    eid = (await priya.ok('POST', '/teach/exams', exam(list))).id;
    await kavin.fails(404, 'GET', `/exams/${eid}`);
    await priya.ok('POST', `/teach/exams/${eid}/publish`);
    await priya.fails(409, 'PUT', `/teach/exams/${eid}`, exam(list));
    assert.ok((await notes()).includes('Exam scheduled'));
    await meera.fails(404, 'GET', `/exams/${eid}`);
    await otherKavin.fails(404, 'GET', `/exams/${eid}`);
    await otherPriya.fails(404, 'GET', `/teach/exams/${eid}`);
  });
  test('starting twice gives the same attempt, with no answers in the paper', async () => {
    const [a, b] = await Promise.all([kavin.ok('POST', `/exams/${eid}/attempts`), kavin.ok('POST', `/exams/${eid}/attempts`)]);
    assert.equal(a.id, b.id);
    aid = a.id;
    const paper = await kavin.ok('GET', `/attempts/${aid}`);
    assert.ok(!/Secret guide|"answer"|"why"/.test(JSON.stringify(paper)));
    assert.ok(Math.abs(new Date(paper.deadline).getTime() - Date.now() - 3600_000) < 5000);
    const order = ['single', 'multi', 'number', 'written'];
    qs = paper.questions.sort((x: any, y: any) => order.indexOf(x.type) - order.indexOf(y.type));
    await divya.fails(404, 'GET', `/attempts/${aid}`);
    await priya.fails(409, 'POST', `/teach/exams/${eid}/unpublish`);
  });
  test('answers autosave, and an old save that arrives late does not replace a newer one', async () => {
    assert.equal((await save(kavin, aid, [{ question: qs[0].id, value: 0, flagged: false, seq: 10 }])).status, 200);
    assert.equal((await save(kavin, aid, [{ question: qs[0].id, value: 1, flagged: true, seq: 20 }])).status, 200);
    assert.equal((await save(kavin, aid, [{ question: qs[0].id, value: 2, flagged: false, seq: 15 }])).status, 200);
    const q = (await kavin.ok('GET', `/attempts/${aid}`)).questions.find((x: any) => x.id === qs[0].id);
    assert.deepEqual([q.value, q.flagged], [1, true]);
    assert.equal((await save(divya, aid, [{ question: qs[0].id, value: 0, flagged: false, seq: 99 }])).status, 404);
  });
  test('Lumi is closed during a test', async () => { assert.equal((await kavin.fails(409, 'POST', '/lumi/messages', { text: 'What is a pair of linear equations?' })).code, 'in_test'); });
  test('submitting works once, and results wait for marking and release', async () => {
    await save(kavin, aid, [{ question: qs[1].id, value: [2, 0], flagged: false, seq: 30 }, { question: qs[2].id, value: '0.334', flagged: false, seq: 30 }, { question: qs[3].id, value: 'My working', flagged: false, seq: 30 }]);
    await Promise.all([kavin.ok('POST', `/attempts/${aid}/submit`), kavin.ok('POST', `/attempts/${aid}/submit`), kavin.ok('POST', `/attempts/${aid}/submit`)]);
    assert.equal((await save(kavin, aid, [{ question: qs[0].id, value: 0, flagged: false, seq: 99 }])).status, 409);
    const r = await kavin.ok('GET', `/attempts/${aid}/result`);
    assert.equal(r.state, 'waiting');
    assert.ok(!('score' in r));
    assert.equal((await kavin.fails(409, 'POST', `/exams/${eid}/attempts`)).error, 'You have no attempts left.');
    assert.equal((await priya.fails(409, 'POST', `/teach/exams/${eid}/release`)).code, 'marking');
  });
  test('a teacher marks the written answer and releases; the student gets marks, feedback, a notice and a certificate', async () => {
    const paper = await priya.ok('GET', `/teach/attempts/${aid}`);
    const w = paper.review.find((x: any) => x.type === 'written');
    assert.deepEqual([w.mine, w.guide, w.marks], ['My working', 'Secret guide', null]);
    await otherPriya.fails(404, 'GET', `/teach/attempts/${aid}`);
    await priya.fails(400, 'PUT', `/teach/attempts/${aid}/marks`, { marks: [{ question: w.id, marks: 9, feedback: '' }] });
    assert.equal((await priya.ok('PUT', `/teach/attempts/${aid}/marks`, { marks: [{ question: w.id, marks: 3, feedback: 'Show each step.' }] })).done, true);
    assert.equal((await kavin.ok('GET', `/attempts/${aid}/result`)).state, 'waiting');
    await priya.ok('POST', `/teach/exams/${eid}/release`);
    const r = await kavin.ok('GET', `/attempts/${aid}/result`);
    assert.deepEqual([r.state, r.score, r.max, r.pct], ['ready', 9, 10, 90]);
    assert.equal(r.review.length, 0, 'answers stay hidden until the exam closes for everyone');
    await sql(`update exams set opens_at = now() - interval '3 hours', closes_at = now() - interval '1 minute' where id = $1`, [eid]);
    const open = await kavin.ok('GET', `/attempts/${aid}/result`);
    assert.equal(open.review.find((x: any) => x.type === 'written').feedback, 'Show each step.');
    assert.ok(!JSON.stringify(open).includes('Secret guide'));
    assert.ok((await notes()).includes('Test result: 90%'));
    assert.ok((await me()).certificates.some((c: any) => c.title === 'Maths – Term 1 Exam'));
  });
  test('a re-check request reaches the teacher and the new mark counts', async () => {
    await kavin.ok('POST', `/attempts/${aid}/recheck`, { note: 'Question 4 has all the steps' });
    assert.ok((await notes(priya)).some((t) => t.includes('re-check')));
    const w = (await priya.ok('GET', `/teach/attempts/${aid}`)).review.find((x: any) => x.type === 'written');
    await priya.ok('PUT', `/teach/attempts/${aid}/marks`, { marks: [{ question: w.id, marks: 4, feedback: 'Agreed.' }] });
    assert.equal((await kavin.ok('GET', `/attempts/${aid}/result`)).pct, 100);
  });
  test('time running out submits what was saved, even if the student has gone', async () => {
    const id = await approved(), over = { title: 'Short exam', release: 'auto', certificate: false };
    const e = (await priya.ok('POST', '/teach/exams', exam([{ id, marks: 2 }], over))).id;
    await priya.ok('POST', `/teach/exams/${e}/publish`);
    const a = (await divya.ok('POST', `/exams/${e}/attempts`)).id;
    const q = (await divya.ok('GET', `/attempts/${a}`)).questions[0];
    await save(divya, a, [{ question: q.id, value: 1, flagged: false, seq: 1 }]);
    await sql(`update attempts set started_at = now() - interval '1 hour', deadline = now() - interval '10 seconds' where id = $1`, [a]);
    assert.equal((await save(divya, a, [{ question: q.id, value: 0, flagged: false, seq: 2 }])).status, 409);
    await Promise.all([runJobs(), runJobs()]);
    const r = await divya.ok('GET', `/attempts/${a}/result`);
    assert.deepEqual([r.state, r.submittedBy, r.pct], ['ready', 'timer', 100]);
    assert.equal((await notes(divya)).filter((t) => t === 'Test result: 100%').length, 1);
  });
  test('exams do not open early, and the closing time shortens a late start', async () => {
    const id = await approved();
    const make = async (o: any) => { const e = (await priya.ok('POST', '/teach/exams', exam([{ id, marks: 1 }], o))).id; await priya.ok('POST', `/teach/exams/${e}/publish`); return e; };
    assert.equal((await kavin.fails(409, 'POST', `/exams/${await make({ title: 'Later', opens: soon(60) })}/attempts`)).error, 'This exam is not open yet.');
    const a = await kavin.ok('POST', `/exams/${await make({ title: 'Closing', closes: soon(10) })}/attempts`);
    const left = new Date((await kavin.ok('GET', `/attempts/${a.id}`)).deadline).getTime() - Date.now();
    assert.ok(left < 10 * 60_000 + 1000);
    await kavin.ok('POST', `/attempts/${a.id}/submit`);
  });
});

describe('Assignments', () => {
  let a: any;
  const up = (p: Person, name: string, data: Buffer) => p.call('POST', `/assignments/${a.id}/files?name=${encodeURIComponent(name)}`, data);
  test('real files upload; wrong, renamed, oversized and infected ones do not', async () => {
    a = (await me()).assignments[0];
    const f = await up(kavin, '../../my work.pdf', makePdf(['Answers']));
    assert.equal(f.status, 200);
    assert.equal(f.data.name, '.._.._my work.pdf');
    assert.equal(f.data.scan, 'clean');
    assert.equal((await up(kavin, 'program.pdf', Buffer.from('MZ\x90\x00 not really a pdf'))).status, 415);
    assert.equal((await up(kavin, 'page.html', Buffer.from('<html><script>alert(1)</script></html>'))).status, 415);
    assert.equal((await up(kavin, 'bad.pdf', Buffer.from('%PDF-1.4 TEST-VIRUS'))).status, 422);
    assert.equal((await up(kavin, 'big.pdf', Buffer.concat([Buffer.from('%PDF-1.4'), Buffer.alloc(11 * 1024 * 1024)]))).status, 413);
    const g = await up(kavin, 'graph.png', PNG);
    await divya.fails(404, 'GET', `/files/${g.data.id}`);
    await priya.fails(404, 'GET', `/files/${g.data.id}`);
    await divya.fails(404, 'DELETE', `/assignments/${a.id}/files/${g.data.id}`);
    await kavin.ok('DELETE', `/assignments/${a.id}/files/${g.data.id}`);
    for (let i = 0; i < 4; i++) assert.equal((await up(kavin, `p${i}.png`, PNG)).status, 200);
    assert.equal((await up(kavin, 'sixth.png', PNG)).status, 409);
  });
  test('a draft is kept, belongs to one assignment, and cannot be sent to another class', async () => {
    await kavin.ok('PUT', `/assignments/${a.id}/draft`, { body: 'Half done' });
    assert.equal((await me()).assignments.find((x: any) => x.id === a.id).body, 'Half done');
    const other = (await me(meera)).assignments[0];
    assert.equal(other.body, null);
    await kavin.fails(404, 'PUT', `/assignments/${other.id}/draft`, { body: 'x' });
    await divya.fails(400, 'POST', `/assignments/${a.id}/submit`, { body: '  ' });
    const seen = (await priya.ok('GET', `/teach/assignments/${a.id}`)).students.find((s: any) => s.name === 'Kavin R.');
    assert.deepEqual([seen.status, seen.body, seen.files], [null, null, []], 'teachers do not see drafts');
  });
  test('submit, return for changes, submit again, grade', async () => {
    await kavin.ok('POST', `/assignments/${a.id}/submit`, { body: 'All done' });
    await kavin.fails(409, 'POST', `/assignments/${a.id}/submit`, { body: 'again' });
    let s = (await priya.ok('GET', `/teach/assignments/${a.id}`)).students.find((x: any) => x.name === 'Kavin R.');
    assert.equal(s.files.length, 5);
    const file = await priya.call('GET', `/files/${s.files[0].id}`);
    assert.match(file.headers.get('content-disposition')!, /^attachment/);
    await otherPriya.fails(404, 'GET', `/files/${s.files[0].id}`);
    await otherPriya.fails(404, 'PUT', `/teach/submissions/${s.id}`, { action: 'grade', marks: 1, feedback: '' });
    await kavin.fails(403, 'PUT', `/teach/submissions/${s.id}`, { action: 'grade', marks: 20, feedback: '' });
    await priya.fails(400, 'PUT', `/teach/submissions/${s.id}`, { action: 'return', feedback: '' });
    await priya.ok('PUT', `/teach/submissions/${s.id}`, { action: 'return', feedback: 'Label the axes.' });
    assert.equal((await me()).assignments.find((x: any) => x.id === a.id).status, 'returned');
    await kavin.ok('POST', `/assignments/${a.id}/submit`, { body: 'Axes labelled' });
    await priya.fails(400, 'PUT', `/teach/submissions/${s.id}`, { action: 'grade', marks: 21, feedback: '' });
    await priya.ok('PUT', `/teach/submissions/${s.id}`, { action: 'grade', marks: 17.5, feedback: 'Good working.' });
    s = (await me()).assignments.find((x: any) => x.id === a.id);
    assert.deepEqual([s.status, s.score, s.feedback, s.marked_by], ['graded', 17.5, 'Good working.', 'Ms. Priya S.']);
    assert.ok((await notes()).includes('Assignment graded: 17.5/20'));
  });
  test('late work is accepted and marked late; due reminders go only to those who have not submitted', async () => {
    const id = (await priya.ok('POST', '/teach/assignments', { classId: maths10.class_id, subjectId: maths10.subject_id, title: 'Due soon', icon: 'sheet', brief: ['Do it'], marks: 5, due: soon(300) })).id;
    await kavin.ok('POST', `/assignments/${id}/submit`, { body: 'Early' });
    await sql(`update assignments set created_at = now() - interval '2 days' where id = $1`, [id]);
    await runJobs(); await runJobs();
    assert.equal((await notes(divya)).filter((t) => t === 'Assignment due soon').length, 1);
    assert.equal((await notes(kavin)).filter((t) => t === 'Assignment due soon').length, 0);
    await sql(`update assignments set due_at = now() - interval '1 hour' where id = $1`, [id]);
    await divya.ok('POST', `/assignments/${id}/submit`, { body: 'Sorry' });
    assert.equal((await me(divya)).assignments.find((x: any) => x.id === id).late, true);
  });
});

describe('Live classes', () => {
  let id = '';
  const link = 'https://us02web.zoom.us/j/123456?pwd=secret';
  const make = (over: any = {}) => ({ classId: maths10.class_id, subjectId: maths10.subject_id, title: 'Maths – Chapter 3', topic: 'Linear equations', starts: soon(10), minutes: 60, link, ...over });
  test('only secure links from known meeting services are accepted', async () => {
    for (const l of ['http://zoom.us/j/1', 'https://zoom.us.evil.example/j/1', 'https://evil.example/zoom.us', 'javascript:alert(1)', 'nonsense']) await priya.fails(400, 'POST', '/teach/live', make({ link: l }));
    await priya.fails(403, 'POST', '/teach/live', make({ subjectId: (await sql(`select id from subjects where code = 'tamil' and grade = 10 limit 1`))[0].id }));
    id = (await priya.ok('POST', '/teach/live', make())).id;
    assert.ok((await notes()).includes('Live class scheduled'));
  });
  test('the link is given only while the class is live, and only to that class', async () => {
    assert.equal((await kavin.fails(409, 'POST', `/live/${id}/join`)).error, 'Your teacher has not started this class yet.');
    await kavin.ok('PUT', `/live/${id}/reminder`, { on: true });
    await runJobs(); await runJobs();
    assert.equal((await notes()).filter((t) => t === 'Your class starts soon').length, 1);
    assert.equal((await notes(divya)).filter((t) => t === 'Your class starts soon').length, 0);
    await priya.ok('POST', `/teach/live/${id}/start`);
    assert.equal((await me()).live.find((l: any) => l.id === id).status, 'live');
    assert.equal((await kavin.ok('POST', `/live/${id}/join`)).url, link);
    await meera.fails(404, 'POST', `/live/${id}/join`);
    await otherKavin.fails(404, 'POST', `/live/${id}/join`);
    assert.ok((await notes(divya)).includes('Your class is live'));
  });
  test('attendance comes from joining, the teacher can correct it, and joining stops at the end', async () => {
    const who = async () => Object.fromEntries((await priya.ok('GET', `/teach/live/${id}/attendance`)).students.map((s: any) => [s.name, s.shown]));
    assert.deepEqual(await who(), { 'Divya S.': 'absent', 'Kavin R.': 'present' });
    await sql(`update live_sessions set started_at = now() - interval '20 minutes' where id = $1`, [id]);
    await divya.ok('POST', `/live/${id}/join`);
    assert.equal((await who())['Divya S.'], 'late');
    await priya.ok('PUT', `/teach/live/${id}/attendance/${await uid('LU10-046')}`, { mark: 'present' });
    assert.equal((await who())['Divya S.'], 'present');
    await priya.fails(404, 'PUT', `/teach/live/${id}/attendance/${await uid('LU09-032')}`, { mark: 'present' });
    await priya.ok('POST', `/teach/live/${id}/end`);
    await kavin.fails(409, 'POST', `/live/${id}/join`);
    await priya.ok('POST', `/teach/live/${id}/recording`, { link: 'https://zoom.us/rec/1' });
    assert.equal((await me()).live.find((l: any) => l.id === id).recording, 'https://zoom.us/rec/1');
  });
  test('cancelling tells the class', async () => {
    const x = (await priya.ok('POST', '/teach/live', make({ starts: soon(2000) }))).id;
    await priya.fails(409, 'POST', `/teach/live/${x}/start`);
    await priya.ok('POST', `/teach/live/${x}/cancel`);
    assert.ok((await notes()).includes('Live class cancelled'));
  });
});

describe('Notifications', () => {
  test('read state, settings and email', async () => {
    const before = await kavin.ok('GET', '/notifications');
    assert.ok(before.unread > 1);
    await kavin.ok('POST', '/notifications/read', { ids: [before.items[0].id] });
    assert.equal((await kavin.ok('GET', '/notifications')).unread, before.unread - 1);
    const theirs = (await divya.ok('GET', '/notifications'));
    await kavin.ok('POST', '/notifications/read', { ids: [theirs.items[0].id] });
    assert.equal((await divya.ok('GET', '/notifications')).unread, theirs.unread, 'one student cannot change another’s');
    await divya.ok('PUT', '/notifications/prefs', { type: 'live', in_app: false, email: true });
    outside.mail.length = 0;
    await priya.ok('POST', '/teach/live', { classId: maths10.class_id, subjectId: maths10.subject_id, title: 'Email test class', topic: '', starts: soon(3000), minutes: 60, link: 'https://meet.google.com/abc' });
    assert.ok(!(await divya.ok('GET', '/notifications')).items.some((n: any) => n.body.includes('Email test class')));
    await runJobs(); await runJobs();
    assert.equal(outside.mail.length, 1);
    assert.match(outside.mail[0], /To: divya@lms\.test/);
    assert.match(outside.mail[0], /Email test class/);
    await kavin.ok('POST', '/notifications/read', {});
    assert.equal((await kavin.ok('GET', '/notifications')).unread, 0);
  });
});

describe('Ask Lumi', () => {
  const ask = (text: string, p = kavin, extra = {}) => p.ok('POST', '/lumi/messages', { text, ...extra });
  test('answers come from approved lessons of the student’s own class, with a source and no personal details sent', async () => {
    outside.aiReply = { outcome: 'answered', answer: 'They never meet.', sources: [1] };
    const r = await ask('I am Kavin, LU10-045, call 98765 43210 or k@x.in. Why do parallel lines have no solution?');
    assert.equal(r.messages[1].body, 'They never meet.');
    assert.match(r.messages[1].sources[0].to, /^\/learning\//);
    assert.equal(r.left, 19);
    const sent = outside.ai.at(-1), text = JSON.stringify(sent);
    assert.equal(sent.model, 'claude-opus-5-5');
    assert.ok(!/Kavin|LU10-045|98765|k@x\.in/.test(text));
    assert.match(sent.system, /Class 10/);
    const nine = (await sql(`select x.body from chunks x join resources r on r.id = x.resource_id join chapters c on c.id = r.chapter_id join subjects s on s.id = c.subject_id where s.grade = 9 and x.label = 'Key Points' limit 1`))[0].body;
    assert.ok(!sent.system.includes(nine));
  });
  test('an answer with no valid source is never shown', async () => {
    outside.aiReply = { outcome: 'answered', answer: 'Made up', sources: [9999] };
    const r = await ask('Tell me about black holes');
    assert.equal(r.messages[1].outcome, 'no_source');
    assert.ok(!r.messages[1].body.includes('Made up'));
  });
  test('refusals and service failures are handled, and a failure does not use up a question', async () => {
    outside.aiStop = 'refusal';
    assert.equal((await ask('something bad')).messages[1].outcome, 'unsafe');
    outside.aiStop = 'end_turn'; outside.aiStatus = 400;
    const left = (await kavin.ok('GET', '/lumi')).left;
    await kavin.fails(503, 'POST', '/lumi/messages', { text: 'Hello maths' });
    outside.aiStatus = 200;
    assert.equal((await kavin.ok('GET', '/lumi')).left, left);
  });
  test('a worrying message gets help at once, is not sent to the AI, and reaches only the wellbeing lead', async () => {
    const n = outside.ai.length;
    const r = await ask('I want to hurt myself', divya);
    assert.equal(r.messages[1].outcome, 'wellbeing');
    assert.match(r.messages[1].body, /1098/);
    assert.equal(outside.ai.length, n);
    assert.ok((await priya.ok('GET', '/teach/lumi')).some((q: any) => q.kind === 'wellbeing' && q.student === 'Divya S.'));
    assert.ok(!(await arun.ok('GET', '/teach/lumi')).some((q: any) => q.kind === 'wellbeing'));
    assert.ok(!JSON.stringify(await priya.ok('GET', '/notifications')).includes('hurt myself'));
  });
  test('ask my teacher: the reply comes back to the student only', async () => {
    const m = (await kavin.ok('GET', '/lumi')).messages.findLast((x: any) => x.role === 'buddy');
    await divya.fails(404, 'POST', `/lumi/messages/${m.id}/teacher`);
    await kavin.ok('POST', `/lumi/messages/${m.id}/teacher`);
    await kavin.ok('POST', `/lumi/messages/${m.id}/teacher`);
    const q = (await arun.ok('GET', '/teach/lumi')).filter((x: any) => x.student === 'Kavin R.' && x.kind === 'help');
    assert.equal(q.length, 1);
    await otherPriya.fails(404, 'POST', `/teach/lumi/${q[0].id}/reply`, { reply: 'Hi' });
    await arun.ok('POST', `/teach/lumi/${q[0].id}/reply`, { reply: 'See page 4.' });
    assert.equal((await kavin.ok('GET', '/lumi')).questions[0].reply, 'See page 4.');
    assert.ok((await notes()).some((t) => t.includes('answered your question')));
  });
  test('picture and voice become text to check; the files are not stored', async () => {
    outside.aiReply = { result: 'question', text: 'Solve $x + 2 = 5$' };
    assert.equal((await kavin.ok('POST', '/lumi/picture', PNG, { 'content-type': 'image/png' })).text, 'Solve $x + 2 = 5$');
    assert.equal(outside.ai.at(-1).messages[0].content[0].source.media_type, 'image/png');
    await kavin.fails(415, 'POST', '/lumi/picture', Buffer.from('<svg>not a photo</svg>'), { 'content-type': 'image/png' });
    await kavin.fails(413, 'POST', '/lumi/picture', Buffer.alloc(6 * 1024 * 1024), { 'content-type': 'image/png' });
    outside.aiReply = { result: 'unsuitable', text: '' };
    await kavin.fails(422, 'POST', '/lumi/picture', PNG, { 'content-type': 'image/png' });
    assert.equal((await kavin.ok('POST', '/lumi/voice', Buffer.from('sound'), { 'content-type': 'audio/webm' })).text, 'What is HCF?');
    outside.speech = '';
    assert.equal((await kavin.fails(422, 'POST', '/lumi/voice', Buffer.from('sound'), { 'content-type': 'audio/webm' })).code, 'silent');
  });
  test('the cards use lessons and real progress, without the AI', async () => {
    await sql('delete from rate_limits');
    const n = outside.ai.length;
    for (const intent of ['explain', 'summary', 'practice', 'plan']) assert.equal((await ask('', kavin, { intent })).messages[1].outcome, 'lessons');
    assert.equal(outside.ai.length, n);
  });
  test('without an AI key Lumi quotes lessons or says it does not know; picture and voice say not connected', async () => {
    const saved = { k: config.anthropicKey, s: config.speechUrl };
    config.anthropicKey = ''; config.speechUrl = '';
    const r = await ask('What is the HCF of prime factors?');
    assert.equal(r.messages[1].outcome, 'lessons');
    assert.match(r.messages[1].body, /HCF/);
    assert.equal((await ask('zebra crossing')).messages[1].outcome, 'no_source');
    assert.equal((await kavin.fails(503, 'POST', '/lumi/picture', PNG, { 'content-type': 'image/png' })).code, 'not_connected');
    assert.equal((await kavin.fails(503, 'POST', '/lumi/voice', Buffer.from('x'), { 'content-type': 'audio/webm' })).code, 'not_connected');
    config.anthropicKey = saved.k; config.speechUrl = saved.s;
  });
  test('the daily limit and how long chats are kept follow the school’s settings', async () => {
    await sql('delete from rate_limits');
    await sql(`update tenants set settings = settings || '{"lumiDailyLimit": 1}' where slug = 'demo'`);
    assert.equal((await kavin.fails(429, 'POST', '/lumi/messages', { text: 'One more maths question' })).code, 'daily_limit');
    await sql(`update tenants set settings = settings - 'lumiDailyLimit' where slug = 'demo'`);
    assert.equal((await kavin.ok('GET', '/lumi')).left, null);
    await sql(`update lumi_messages set created_at = now() - interval '91 days' where id = (select id from lumi_messages limit 1)`);
    const [{ n }] = await sql('select count(*)::int as n from lumi_messages');
    await runJobs();
    assert.equal((await sql('select count(*)::int as n from lumi_messages'))[0].n, n - 1);
  });
});

describe('Certificates', () => {
  const check = (code: string) => new Person().ok('GET', `/public/certificates/${code}`);
  test('anyone can check one, and sees only what is printed on it', async () => {
    const c = (await me()).certificates[0];
    const r = await check(c.id.toLowerCase());
    assert.deepEqual(Object.keys(r).sort(), ['date', 'holder', 'id', 'result', 'school', 'title']);
    assert.deepEqual([r.result, r.holder], ['valid', 'Kavin R.']);
    const qr = await kavin.ok('GET', `/certificates/${c.id}/qr`);
    assert.equal(qr.url, `http://lms.test/#/verify/${c.id}`);
    assert.match(qr.image, /^data:image\/png;base64/);
    await divya.fails(404, 'GET', `/certificates/${c.id}/qr`);
    assert.equal((await check('LU-2222-2222-2222')).result, 'not_found');
    assert.equal((await check("x' or 1=1")).result, 'not_found');
  });
  test('a record changed behind the app’s back fails the check', async () => {
    const c = (await me()).certificates[0];
    await sql(`update certificates set holder = 'Someone Else' where public_id = $1`, [c.id]);
    assert.equal((await check(c.id)).result, 'not_found');
    await sql(`update certificates set holder = 'Kavin R.' where public_id = $1`, [c.id]);
  });
  test('teachers can issue and withdraw for their own students', async () => {
    const id = await uid('LU10-046');
    await priya.ok('POST', `/teach/students/${id}/certificates`, { title: 'Maths Olympiad Practice' });
    await priya.fails(409, 'POST', `/teach/students/${id}/certificates`, { title: 'Maths Olympiad Practice' });
    await otherPriya.fails(404, 'POST', `/teach/students/${id}/certificates`, { title: 'Fake award' });
    const s = (await priya.ok('GET', '/teach/students')).find((x: any) => x.id === id).certificates[0];
    await otherPriya.fails(404, 'POST', `/teach/certificates/${s.id}/revoke`, { reason: 'Not yours' });
    await priya.ok('POST', `/teach/certificates/${s.id}/revoke`, { reason: 'Issued by mistake' });
    const r = await check(s.code);
    assert.equal(r.result, 'withdrawn');
    assert.ok(!JSON.stringify(r).includes('Divya'));
    await divya.fails(404, 'GET', `/certificates/${s.code}/qr`);
  });
});

test('resetting study data keeps marks, submissions, exams and certificates', async () => {
  await kavin.ok('POST', '/me/reset');
  const d = await me();
  assert.equal(d.resources.every((r: any) => r.pct === 0 && !r.saved), true);
  assert.ok(d.tests.length && d.certificates.length && d.assignments.some((a: any) => a.status === 'graded'));
});
