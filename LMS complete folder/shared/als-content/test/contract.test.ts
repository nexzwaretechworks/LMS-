import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  levelForClass, classesOfLevel, parseClassNo, toClassId, findSubject, subjectIdFor, syllabusChapterId,
  parseSyllabusChapterId, isId, visibilityOf, hasPublishedVersion, toPublishedCourse, resolveApiConfig,
  CONTENT_ENDPOINTS, createContentApi, createMemoryContentSource, createLevelContentService, chooseContentSource,
  buildMockPublishedCourses, type Course,
} from '../src';

test('levels: class -> level matches the portals', () => {
  assert.deepEqual([1, 5, 6, 8, 9, 10, 11, 12].map(levelForClass), ['primary', 'primary', 'middle', 'middle', 'high', 'high', 'higher-secondary', 'higher-secondary']);
  assert.equal(levelForClass(0), null); assert.equal(levelForClass(13), null); assert.equal(levelForClass(4.5), null);
  assert.deepEqual(classesOfLevel('middle'), [6, 7, 8]);
  assert.equal(parseClassNo('class-7'), 7); assert.equal(parseClassNo('Class 11'), 11); assert.equal(parseClassNo('class-13'), null);
  assert.equal(toClassId(9), 'class-9');
});

test('subjects: every spelling used by the portals resolves to one id', () => {
  for (const [name, id] of [['Mathematics', 'maths'], ['Maths', 'maths'], ['maths', 'maths'], ['MATH', 'maths'], ['Social Science', 'social'],
    ['Social', 'social'], ['Business Studies', 'business'], ['polsci', 'polsci'], ['Political Science', 'polsci'], ['EVS', 'evs']] as const) {
    assert.equal(subjectIdFor(name), id, name);
  }
  assert.equal(findSubject('Astrology'), null);
});

test('ids: Content Creator formats', () => {
  assert.equal(syllabusChapterId('Mathematics', 4, 6), 'SYL-MATH-4-06');
  assert.deepEqual(parseSyllabusChapterId('SYL-PHY-11-03'), { subjectCode: 'PHY', classNo: 11, chapterNumber: 3 });
  assert.ok(isId('course', 'CRS-0001')); assert.ok(isId('lesson', 'LSN-0042')); assert.ok(!isId('course', 'CRS-1'));
  assert.throws(() => syllabusChapterId('Astrology', 4, 1));
});

const base: Course = {
  id: 'CRS-0001', creatorId: 'ALS-CC-001', title: 'Fractions', description: 'd', board: 'CBSE', subject: 'Mathematics', classNo: 4,
  syllabusChapterId: 'SYL-MATH-4-06', coverColor: '#123456', status: 'Draft', version: 1, availableForPackages: true,
  chapters: [{ id: 'CH-0001', title: 'Intro', lessons: [{ id: 'LSN-0001', type: 'theory', title: 'What is a fraction', estMinutes: 10, updatedAt: '2026-01-01' }] }],
  versions: [{ version: 1, status: 'Draft', at: '2026-01-01', note: '' }], createdAt: '2026-01-01', updatedAt: '2026-01-02',
};

test('visibility: drafts are never delivered; edits after publishing deliver the LIVE version', () => {
  for (const s of ['Draft', 'Submitted', 'In review', 'Changes requested'] as const) assert.equal(visibilityOf(s), 'draft');
  assert.equal(visibilityOf('Published'), 'published');
  assert.equal(toPublishedCourse(base), null);
  assert.equal(hasPublishedVersion(base), false);

  const published: Course = { ...base, status: 'Published', liveVersion: 1, versions: [{ version: 1, status: 'Published', at: '2026-02-01', note: '', snapshot: base.chapters }] };
  const p = toPublishedCourse(published)!;
  assert.equal(p.visibility, 'published'); assert.equal(p.level, 'primary'); assert.equal(p.classId, 'class-4');
  assert.equal(p.subjectId, 'maths'); assert.equal(p.syllabusChapterNumber, 6); assert.equal(p.publishedAt, '2026-02-01');

  // v2 being edited: LMS still sees v1's snapshot, never the draft's new chapter.
  const editing: Course = { ...published, status: 'Draft', version: 2,
    chapters: [...base.chapters, { id: 'CH-0002', title: 'DRAFT ONLY', lessons: [] }],
    versions: [...published.versions, { version: 2, status: 'Draft', at: '2026-03-01', note: '' }] };
  const live = toPublishedCourse(editing)!;
  assert.equal(live.version, 1);
  assert.ok(!live.chapters.some((c) => c.title === 'DRAFT ONLY'));
});

test('config: no URL = mock; URL = api, trailing slash removed', () => {
  assert.deepEqual(resolveApiConfig({}), { mode: 'mock', baseUrl: null });
  assert.deepEqual(resolveApiConfig(undefined), { mode: 'mock', baseUrl: null });
  assert.deepEqual(resolveApiConfig({ VITE_ALS_API_BASE_URL: ' https://api.example/api/ ' }), { mode: 'api', baseUrl: 'https://api.example/api' });
});

test('endpoints and client: paths come from one map; base URL is configurable', async () => {
  assert.equal(CONTENT_ENDPOINTS.authoring.submitCourse('CRS-0001'), '/courses/CRS-0001/submit');
  assert.equal(CONTENT_ENDPOINTS.delivery.listPublishedCourses({ level: 'middle', classId: 'class-7', subjectId: 'science' }),
    '/content/published-courses?level=middle&classId=class-7&subjectId=science');
  const calls: { url: string; init?: RequestInit }[] = [];
  const fakeFetch = (async (url: string, init?: RequestInit) => { calls.push({ url, init }); return new Response('{"ok":true}', { status: 200 }); }) as unknown as typeof fetch;
  const api = createContentApi({ baseUrl: 'https://api.example/api/', fetch: fakeFetch, headers: () => ({ Authorization: 'Bearer t' }) });
  await api.authoring.saveDraft('CRS-0001', { title: 'x' });
  assert.equal(calls[0]!.url, 'https://api.example/api/courses/CRS-0001');
  assert.equal(calls[0]!.init!.method, 'PATCH');
  assert.deepEqual(JSON.parse(String(calls[0]!.init!.body)), { logAction: 'Saved draft', title: 'x' });
  assert.equal((calls[0]!.init!.headers as Record<string, string>).Authorization, 'Bearer t');
});

test('delivery: a level service only returns published content of its own level', async () => {
  const primary = buildMockPublishedCourses({ level: 'primary', board: 'CBSE', items: [{ classNo: 3, subject: 'Maths', chapters: ['Numbers', 'Shapes'] }] });
  const middle = buildMockPublishedCourses({ level: 'middle', board: 'CBSE', items: [{ classNo: 7, subject: 'Science', chapters: ['Nutrition in Plants'] }] });
  const sneaky = { ...middle[0]!, id: 'CRS-9999', level: 'primary' as const }; // mislabelled by a source
  const draft = { ...primary[0]!, id: 'CRS-9998', visibility: 'draft' as unknown as 'published' };
  const source = createMemoryContentSource(() => [...primary, ...middle, sneaky, draft]);
  const svc = createLevelContentService({ level: 'primary', source });
  const list = await svc.listCourses();
  assert.deepEqual(list.map((c) => c.id), primary.map((c) => c.id));
  assert.equal(await svc.getCourse(middle[0]!.id), null);
  assert.equal(await svc.getCourse('CRS-9998'), null);
  await assert.rejects(() => svc.listCourses({ classId: 'class-7' }));
  assert.deepEqual(await svc.listSubjects('class-3'), [{ id: 'maths', name: 'Mathematics' }]);
  assert.equal(list[0]!.syllabusChapterId, 'SYL-MATH-3-01');
  assert.throws(() => buildMockPublishedCourses({ level: 'primary', board: 'x', items: [{ classNo: 7, subject: 'maths', chapters: ['a'] }] }));
});

test('chooseContentSource: mock without a URL, api with one', () => {
  const mock = () => createMemoryContentSource(() => []);
  assert.equal(chooseContentSource({}, mock).kind, 'mock');
  assert.equal(chooseContentSource({ VITE_ALS_API_BASE_URL: 'https://api.example/api' }, mock).kind, 'api');
});
