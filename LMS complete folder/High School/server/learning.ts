import type { Db } from './db';
import type { User } from './http';
import { awardCertificate } from './certificates';

export const REWARD = 100;
export const PASS_MARK = 80;

const DAY = (tz: string) => `(now() at time zone '${tz.replace(/[^\w/+-]/g, '')}')::date`;

/** One history line per item per day. This is also what the streak is counted from. */
export const logActivity = (db: Db, user: User, a: { kind: string; title: string; place: string; result: string; key: string }) =>
  db.one(
    `insert into activity (user_id, kind, title, place, result, key, day) values ($1, $2, $3, $4, $5, $6, ${DAY(user.timezone)})
     on conflict (user_id, key, day) do update set result = excluded.result, title = excluded.title, at = now()`,
    [user.id, a.kind, a.title, a.place, a.result, a.key]);

export async function streakOf(db: Db, user: User) {
  const days = await db.all<{ ago: number }>(`select distinct ${DAY(user.timezone)} - day as ago from activity where user_id = $1 order by ago limit 400`, [user.id]);
  const runs: number[] = [];
  days.forEach(({ ago }, i) => { if (i && ago === days[i - 1].ago + 1) runs[runs.length - 1]++; else runs.push(1); });
  // A streak is alive if the student learned today or yesterday.
  return { streak: days[0]?.ago <= 1 ? runs[0] : 0, best: Math.max(0, ...runs), week: days.filter((d) => d.ago < 7).length };
}

export interface ChapterState {
  id: string; code: string; n: number; title: string;
  theory: number; video: number; practice: number; test: number;
  best: number | null; solved: number; total: number; testId: string | null;
  pct: number; completed: boolean; started: boolean; published: boolean; last: string | null;
}

/** The single place that decides how far a student is through each chapter. */
export async function chapterStates(db: Db, user: User, only?: string): Promise<ChapterState[]> {
  const rows = await db.all(
    `select c.id, s.code, c.n, c.title, v.path as last, cc.at is not null as completed,
       r.lessons, r.theory, r.video, r.resources, r.mean, q.total, q.solved, e.id as test_id, b.best
     from chapters c join subjects s on s.id = c.subject_id
     join classes k on k.id = $2 and k.grade = s.grade
     left join chapter_visits v on v.chapter_id = c.id and v.user_id = $1
     left join chapter_completions cc on cc.chapter_id = c.id and cc.user_id = $1
     left join lateral (
       select count(*)::int as resources, count(*) filter (where r.kind = 'lesson')::int as lessons, avg(coalesce(p.pct, 0))::int as mean,
         (array_agg(coalesce(p.pct, 0) order by r.position, r.created_at) filter (where r.kind = 'lesson'))[1] as theory,
         (array_agg(coalesce(p.pct, 0) order by r.position, r.created_at) filter (where r.kind = 'video'))[1] as video
       from resources r left join resource_progress p on p.resource_id = r.id and p.user_id = $1
       where r.chapter_id = c.id and r.status = 'approved') r on true
     left join lateral (
       select count(*)::int as total, count(ps.question_id)::int as solved
       from questions q left join practice_solved ps on ps.question_id = q.id and ps.user_id = $1
       where q.chapter_id = c.id and q.status = 'approved' and q.core_position is not null) q on true
     left join exams e on e.chapter_id = c.id and e.kind = 'chapter_test' and e.status = 'published'
     left join lateral (select max(floor(a.score / nullif(a.max_score, 0) * 100))::int as best from attempts a where a.exam_id = e.id and a.user_id = $1 and a.status = 'marked') b on true
     where $3::uuid is null or c.id = $3 order by s.position, c.n`, [user.id, user.classId, only ?? null]);
  return rows.map((r) => {
    const steps: number[] = [];
    const add = (has: boolean, v: number) => { if (has) steps.push(v); return has ? v : 0; };
    const lesson = r.lessons > 0;
    const theory = add(lesson, (r.theory ?? 0) / 100);
    const video = add(lesson && r.video !== null, (r.video ?? 0) / 100);
    const practice = add(lesson && r.total > 0, r.total ? r.solved / r.total : 0);
    const test = add(lesson && !!r.test_id, (r.best ?? 0) >= PASS_MARK ? 1 : 0);
    const share = lesson ? steps.reduce((a, b) => a + b, 0) / steps.length : (r.mean ?? 0) / 100;
    const done = r.completed as boolean;
    const full = done ? 1 : 0;
    return {
      id: r.id, code: r.code, n: r.n, title: r.title, last: r.last,
      theory: full || theory, video: full || video, practice: full || practice, test: full || test,
      best: r.best, solved: r.solved, total: r.total, testId: r.test_id,
      pct: done ? 100 : Math.floor(share * 100 + 1e-6), completed: done, published: r.resources > 0,
      started: !done && (share > 0 || r.best !== null || (r.resources > 0 && !!r.last)),
    };
  });
}

/** Call after anything that can finish a chapter. The reward is given once. */
export async function checkCompletion(db: Db, user: User, chapterId: string) {
  const [c] = await chapterStates(db, user, chapterId);
  if (!c || c.completed || !c.published || c.pct < 100) return;
  const first = await db.one('insert into chapter_completions (user_id, chapter_id) values ($1, $2) on conflict do nothing returning 1 as ok', [user.id, chapterId]);
  if (!first) return;
  await db.one('insert into points (user_id, key, points) values ($1, $2, $3) on conflict do nothing', [user.id, `chapter:${chapterId}`, REWARD]);
  const sub = await db.one('select s.id, s.name, count(*)::int as total, count(cc.at)::int as done from subjects s join chapters c on c.subject_id = s.id left join chapter_completions cc on cc.chapter_id = c.id and cc.user_id = $2 where s.id = (select subject_id from chapters where id = $1) group by s.id', [chapterId, user.id]);
  if (sub && sub.total === sub.done) await awardCertificate(db, user.id, `subject:${sub.id}`, `${sub.name} – All Chapters Completed`, user.timezone);
}

export type Range = [number, number];
export function mergeRanges(list: Range[]): Range[] {
  const out: Range[] = [];
  for (const [a, b] of [...list].sort((x, y) => x[0] - y[0])) {
    const last = out[out.length - 1];
    if (last && a <= last[1] + 0.01) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}
export const covered = (r: Range[]) => r.reduce((s, [a, b]) => s + b - a, 0);
