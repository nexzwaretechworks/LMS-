/**
 * LMS content delivery. Each LMS creates ONE service locked to its school level. Whatever the source
 * (mock today, backend later), the service only asks for and only returns PUBLISHED content of THAT
 * level: a Middle School page can never show a Primary course or a draft.
 */
import { createContentApi } from './client';
import { resolveApiConfig, type EnvLike } from './config';
import { getSchoolLevel, isClassInLevel, parseClassNo, type ClassId, type SchoolLevelId } from './levels';
import type { PublishedCourse, PublishedCourseQuery } from './models';
import { SUBJECTS, subjectIdFor } from './subjects';

/** Where published content comes from. */
export interface ContentSource {
  /** 'mock' (local demo data, nothing shared between apps) or 'api' (the backend). */
  readonly kind: 'mock' | 'api';
  listPublishedCourses(q: PublishedCourseQuery): Promise<PublishedCourse[]>;
  getPublishedCourse(id: string): Promise<PublishedCourse | null>;
}

/**
 * A mock source over local data. It applies the same filters the backend will. `load` may be async
 * (e.g. a dynamic import) so an app can keep its mock data out of a live bundle; it runs once.
 */
export function createMemoryContentSource(load: () => PublishedCourse[] | Promise<PublishedCourse[]>): ContentSource {
  let rows: Promise<PublishedCourse[]> | null = null;
  const all = () => (rows ??= Promise.resolve().then(load));
  const matches = (c: PublishedCourse, q: PublishedCourseQuery) =>
    c.level === q.level && (!q.classId || c.classId === q.classId) && (!q.subjectId || c.subjectId === q.subjectId);
  return {
    kind: 'mock',
    async listPublishedCourses(q) { return (await all()).filter((c) => matches(c, q)); },
    async getPublishedCourse(id) { return (await all()).find((c) => c.id === id) ?? null; },
  };
}

/** The backend source. */
export function createHttpContentSource(opts: { baseUrl: string; headers?: () => Record<string, string> }): ContentSource {
  const api = createContentApi(opts);
  return { kind: 'api', listPublishedCourses: api.delivery.listPublishedCourses, getPublishedCourse: api.delivery.getPublishedCourse };
}

/** 'api' source when VITE_ALS_API_BASE_URL is set, else the app's mock source. */
export function chooseContentSource(env: EnvLike | null | undefined, mock: () => ContentSource, headers?: () => Record<string, string>): ContentSource {
  const cfg = resolveApiConfig(env);
  return cfg.mode === 'api' && cfg.baseUrl ? createHttpContentSource({ baseUrl: cfg.baseUrl, headers }) : mock();
}

export interface LevelContentService {
  readonly level: SchoolLevelId;
  readonly sourceKind: 'mock' | 'api';
  /** Published courses of this level, optionally for one class and/or subject. */
  listCourses(filter?: { classId?: ClassId; subjectId?: string }): Promise<PublishedCourse[]>;
  /** One published course of this level, or null (not found, not published, or another level). */
  getCourse(id: string): Promise<PublishedCourse | null>;
  /** Subjects that have published content for a class of this level. */
  listSubjects(classId?: ClassId): Promise<{ id: string; name: string }[]>;
}

export function createLevelContentService(opts: { level: SchoolLevelId; source: ContentSource }): LevelContentService {
  const { level, source } = opts;
  getSchoolLevel(level); // throws on an unknown level
  const belongs = (c: PublishedCourse | null): c is PublishedCourse =>
    !!c && c.visibility === 'published' && c.level === level && isClassInLevel(c.classNo, level);

  async function listCourses(filter: { classId?: ClassId; subjectId?: string } = {}) {
    if (filter.classId) {
      const n = parseClassNo(filter.classId);
      if (n === null || !isClassInLevel(n, level)) throw new Error(`${filter.classId} is not a class of the ${level} level`);
    }
    const subjectId = filter.subjectId ? (subjectIdFor(filter.subjectId) ?? filter.subjectId) : undefined;
    const rows = await source.listPublishedCourses({ level, classId: filter.classId, subjectId });
    // Defence in depth: never show a draft or another level's course, whatever the source returns.
    return rows.filter(belongs).filter((c) => (!filter.classId || c.classId === filter.classId) && (!subjectId || c.subjectId === subjectId));
  }

  return {
    level,
    sourceKind: source.kind,
    listCourses,
    async getCourse(id) {
      const c = await source.getPublishedCourse(id);
      return belongs(c) ? c : null;
    },
    async listSubjects(classId) {
      const ids = new Set((await listCourses({ classId })).map((c) => c.subjectId));
      return SUBJECTS.filter((s) => ids.has(s.id)).map((s) => ({ id: s.id, name: s.name }));
    },
  };
}
