/* Creators, curriculum, library and packages. */
import { PERMISSIONS } from '@/modules/content-creators/permissions';
import { readDb, writeDb } from '@/store/demoDb';
import type {
  Allocation,
  Chapter,
  CreateCreatorInput,
  CreatorDetail,
  DemoDb,
  PackageInput,
  Package,
  Permissions,
  UpdateCreatorInput,
} from '@/types';
import { today } from '@/utils/dates';
import { nextCreatorId, nextId } from '@/utils/ids';
import { assertEmailFree, endpoint, find, log, permissionChanges, Problem, readPermissions } from '../http';
import { creatorView, packageView } from '../selectors';

const getCreator = (db: DemoDb, id: string) => find(db.creators, (c) => c.id === id, 'This creator');
const getBoard = (db: DemoDb, id: string) => find(db.boards, (b) => b.id === id, 'This board');
const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'item';

const unique = (base: string, taken: string[]) => {
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`;
  return id;
};

function assertPublishPolicy(db: DemoDb, permissions: Permissions) {
  if (permissions.publish && db.settings.policies.publishing === 'approval_required') {
    throw new Problem(422, 'Platform rules require approval, so direct publishing cannot be granted.');
  }
}

export const creatorHandlers = [
  endpoint('get', '/creators', () => {
    const db = readDb();
    return db.creators.map((c) => creatorView(db, c));
  }),
  endpoint('get', '/creators/next-id', () => ({ id: nextCreatorId(readDb().creators.map((c) => c.id)) })),
  endpoint('post', '/creators', ({ body, actor }) => {
    const { name, email, mobile, allocation, permissions } = body as CreateCreatorInput;
    return writeDb((db) => {
      assertEmailFree(db, email);
      const granted = readPermissions(PERMISSIONS, permissions);
      assertPublishPolicy(db, granted);
      const id = nextCreatorId(db.creators.map((c) => c.id));
      const creator = {
        id,
        name,
        email,
        mobile,
        allocation,
        permissions: granted,
        status: 'invited' as const,
        lastActive: null,
      };
      db.creators.push(creator);
      log(db, actor, 'Content Creators', `Creator ${name} was invited`, {
        creatorId: id,
        account: 'creator',
      });
      return creatorView(db, creator);
    });
  }),
  endpoint('get', '/creators/:id', ({ params }): CreatorDetail => {
    const db = readDb();
    const creator = getCreator(db, params.id);
    return {
      ...creatorView(db, creator),
      recentCourses: db.content
        .filter((c) => c.authorId === creator.id)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 4),
      activity: db.activity.filter((a) => a.creatorId === creator.id).slice(0, 10),
    };
  }),
  endpoint('put', '/creators/:id', ({ params, body, actor }) =>
    writeDb((db) => {
      const { name, email, mobile } = body as UpdateCreatorInput;
      const creator = getCreator(db, params.id);
      assertEmailFree(db, email, creator.id);
      Object.assign(creator, { name, email, mobile });
      log(db, actor, 'Content Creators', `Details of creator ${name} were updated`, {
        creatorId: creator.id,
        account: 'creator',
      });
      return creatorView(db, creator);
    }),
  ),
  endpoint('put', '/creators/:id/allocation', ({ params, body, actor }) =>
    writeDb((db) => {
      const creator = getCreator(db, params.id);
      creator.allocation = body as Allocation;
      log(db, actor, 'Content Creators', `Allocation for ${creator.name} was updated`, {
        creatorId: creator.id,
        account: 'creator',
      });
      return creatorView(db, creator);
    }),
  ),
  endpoint('put', '/creators/:id/permissions', ({ params, body, actor }) =>
    writeDb((db) => {
      const creator = getCreator(db, params.id);
      const next = readPermissions(PERMISSIONS, body);
      // Turning direct publishing off is always allowed; only a new grant is checked.
      if (!creator.permissions.publish) assertPublishPolicy(db, next);
      const changes = permissionChanges(PERMISSIONS, creator.permissions, next);
      creator.permissions = next;
      if (changes) {
        log(db, actor, 'Content Creators', `Permissions for ${creator.name} were updated: ${changes}`, {
          creatorId: creator.id,
          account: 'creator',
        });
      }
      return creatorView(db, creator);
    }),
  ),
];

export const curriculumHandlers = [
  endpoint('get', '/curriculum/boards', () => readDb().boards),
  endpoint('get', '/curriculum/chapters', ({ query }) =>
    readDb().chapters.filter(
      (c) =>
        c.versionId === query.get('version') &&
        c.classNo === Number(query.get('class')) &&
        c.subjectId === query.get('subject'),
    ),
  ),
  endpoint('post', '/curriculum/boards', ({ body, actor }) =>
    writeDb((db) => {
      const { name, version } = body as { name: string; version: string };
      if (db.boards.some((b) => [b.name, b.fullName].some((n) => n.toLowerCase() === name.toLowerCase()))) {
        throw new Problem(409, `${name} already exists.`);
      }
      const id = unique(slug(name), db.boards.map((b) => b.id)); // prettier-ignore
      const board = {
        id,
        name,
        fullName: name,
        versions: [{ id: `${id}-v1`, label: `${version} · v1` }],
        subjects: [],
      };
      db.boards.push(board);
      log(db, actor, 'Curriculum', `Board ${name} was added`);
      return board;
    }),
  ),
  endpoint('post', '/curriculum/boards/:id/subjects', ({ params, body, actor }) =>
    writeDb((db) => {
      const board = getBoard(db, params.id);
      const { name, classes } = body as { name: string; classes: number[] };
      if (board.subjects.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
        throw new Problem(409, `${board.name} already has ${name}.`);
      }
      const subject = {
        id: unique(`${board.id}-${slug(name)}`, board.subjects.map((s) => s.id)), // prettier-ignore
        name,
        classes: [...classes].sort((a, b) => a - b),
      };
      board.subjects.push(subject);
      log(db, actor, 'Curriculum', `${name} was added to ${board.name}`);
      return subject;
    }),
  ),
  endpoint('post', '/curriculum/chapters', ({ body, actor }) =>
    writeDb((db) => {
      const input = body as Pick<Chapter, 'boardId' | 'versionId' | 'classNo' | 'subjectId' | 'title'>;
      const same = (c: Chapter) =>
        c.versionId === input.versionId && c.classNo === input.classNo && c.subjectId === input.subjectId;
      if (db.chapters.some((c) => same(c) && c.title.toLowerCase() === input.title.toLowerCase())) {
        throw new Problem(409, `${input.title} is already in this subject.`);
      }
      const prefix = `${input.versionId}-${input.subjectId}-${input.classNo}-`;
      const chapter: Chapter = {
        id: nextId(prefix, db.chapters.map((c) => c.id), 1), // prettier-ignore
        ...input,
        lessons: 0,
        status: 'not_started',
      };
      db.chapters.push(chapter);
      log(db, actor, 'Curriculum', `Chapter ${input.title} was added to Class ${input.classNo}`);
      return chapter;
    }),
  ),
];

export const libraryHandlers = [
  endpoint('get', '/content', () => readDb().content),
  endpoint('post', '/content/:id/review', ({ params, body, actor }) => {
    const { decision, reason } = body as { decision: 'approve' | 'request_changes'; reason: string };
    return writeDb((db) => {
      const item = find(db.content, (c) => c.id === params.id, 'This item');
      if (item.status !== 'in_review')
        throw new Problem(409, `${item.title} is no longer waiting for review.`);
      if (decision === 'request_changes' && !reason.trim()) {
        throw new Problem(422, 'Give a reason so the creator knows what to change.');
      }
      const now = new Date().toISOString();
      item.updatedAt = now;
      if (decision === 'approve') {
        item.status = 'published';
        item.publishedAt = now;
        delete item.reviewNote;
      } else {
        item.status = 'changes_requested';
        item.reviewNote = reason.trim();
      }
      const board = getBoard(db, item.boardId);
      const subjectId = board.subjects.find((s) => s.name === item.subject)?.id;
      const chapter = db.chapters.find(
        (c) =>
          c.versionId === board.versions[0].id &&
          c.classNo === item.classNo &&
          c.subjectId === subjectId &&
          c.title === item.chapter,
      );
      if (chapter && chapter.status !== 'published')
        chapter.status = decision === 'approve' ? 'published' : 'draft';
      log(
        db,
        actor,
        'Content Library',
        decision === 'approve'
          ? `${item.title} was approved and published`
          : `Changes requested on ${item.title}`,
        item.authorId ? { creatorId: item.authorId } : {},
      );
      return item;
    });
  }),
];

function assertPackage(db: DemoDb, input: PackageInput, publish: boolean, exceptId?: string) {
  if (db.packages.some((p) => p.id !== exceptId && p.name.toLowerCase() === input.name.toLowerCase())) {
    throw new Problem(409, `A package named ${input.name} already exists.`);
  }
  if (publish && input.courseIds.length === 0) {
    throw new Problem(422, 'Add at least one published course before publishing.');
  }
  for (const id of input.courseIds) {
    const course = find(db.content, (c) => c.id === id, 'This course');
    if (course.status !== 'published') throw new Problem(422, `${course.title} is not published yet.`);
  }
}

type SavePackage = PackageInput & { status: Package['status'] };

export const packageHandlers = [
  endpoint('get', '/packages', () => {
    const db = readDb();
    return db.packages.map((p) => packageView(db, p));
  }),
  endpoint('get', '/packages/:id', ({ params }) => {
    const db = readDb();
    return packageView(db, find(db.packages, (p) => p.id === params.id, 'This package')); // prettier-ignore
  }),
  endpoint('post', '/packages', ({ body, actor }) => {
    const input = body as SavePackage;
    return writeDb((db) => {
      assertPackage(db, input, input.status === 'published');
      const pkg: Package = {
        ...input,
        id: nextId('PKG-', db.packages.map((p) => p.id), 3), // prettier-ignore
        createdAt: today(),
      };
      db.packages.push(pkg);
      log(
        db,
        actor,
        'Packages',
        `Package ${pkg.name} was ${input.status === 'draft' ? 'saved as a draft' : 'published'}`,
      );
      return packageView(db, pkg);
    });
  }),
  endpoint('put', '/packages/:id', ({ params, body, actor }) => {
    const input = body as SavePackage;
    return writeDb((db) => {
      const pkg = find(db.packages, (p) => p.id === params.id, 'This package');
      assertPackage(db, input, input.status === 'published', pkg.id);
      if (input.status === 'draft' && packageView(db, pkg).schoolCount > 0) {
        throw new Problem(409, `${pkg.name} is used by schools, so it cannot go back to draft.`);
      }
      Object.assign(pkg, input);
      log(db, actor, 'Packages', `Package ${pkg.name} was updated`);
      return packageView(db, pkg);
    });
  }),
];
