import { Router } from 'express';
import { z } from 'zod';
import type { Db } from '../db';
import { Fail, STAFF, STUDENT, audit, body, id, notFound, route, type User } from '../http';
import { logActivity } from '../learning';
import { classStudents, dateText, notify } from '../notify';
import { canTeach, teachingOf } from '../scope';

export const live = Router();

/** Meeting services a join link may point to. A school can change the list in its settings (`liveHosts`). */
const HOSTS = ['zoom.us', 'meet.google.com', 'teams.microsoft.com', 'teams.live.com', 'webex.com'];
function checkLink(user: User, raw: string) {
  const hosts: string[] = user.settings.liveHosts ?? HOSTS;
  let u: URL;
  try { u = new URL(raw); } catch { throw new Fail(400, 'Paste the full meeting link, starting with https://', 'invalid'); }
  if (u.protocol !== 'https:' || u.username || !hosts.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`))) throw new Fail(400, `Use a secure link from one of these: ${hosts.join(', ')}.`, 'bad_link');
  return u.toString();
}

/** A class nobody started is shown as missed once its time has passed. */
const STATE = `case when l.status = 'scheduled' and l.ends_at < now() then 'missed' else l.status end`;

export const liveFor = (db: Db, user: User, only?: string) => db.all(
  `select l.id, l.title, l.topic, l.starts_at as starts, l.ends_at as ends, l.started_at, l.ended_at, ${STATE} as status, l.recording_url as recording, s.code as subject, t.name as teacher,
     r.user_id is not null as reminder, a.first_joined as joined, a.teacher_mark as attendance
   from live_sessions l join subjects s on s.id = l.subject_id join users t on t.id = l.teacher_id
   left join live_reminders r on r.session_id = l.id and r.user_id = $1 left join attendance a on a.session_id = l.id and a.user_id = $1
   where l.class_id = $2 and ($3::uuid is null or l.id = $3) and l.starts_at > now() - interval '120 days' order by (l.status = 'live') desc, l.starts_at`, [user.id, user.classId, only ?? null]);

live.post('/live/:id/join', route(STUDENT, async ({ req, user, db }) => {
  const [l] = await liveFor(db, user, id(req));
  if (!l) throw notFound();
  if (l.status !== 'live') throw new Fail(409, l.status === 'cancelled' ? 'Your teacher cancelled this class.' : l.status === 'scheduled' ? 'Your teacher has not started this class yet.' : 'This class has ended.', 'not_live');
  await db.one(`insert into attendance as a (session_id, user_id, first_joined, last_joined, joins) values ($1, $2, now(), now(), 1)
    on conflict (session_id, user_id) do update set first_joined = coalesce(a.first_joined, now()), last_joined = now(), joins = a.joins + 1`, [l.id, user.id]);
  await logActivity(db, user, { kind: 'live', title: `Joined ${l.title}`, place: l.teacher, result: 'Joined', key: `live:${l.id}` });
  return { url: (await db.one('select join_url from live_sessions where id = $1', [l.id]))!.join_url };
}));
live.put('/live/:id/reminder', route(STUDENT, async ({ req, user, db }) => {
  const b = body(req, z.object({ on: z.boolean() }));
  const [l] = await liveFor(db, user, id(req));
  if (!l) throw notFound();
  if (b.on) await db.one('insert into live_reminders (user_id, session_id) values ($1, $2) on conflict do nothing', [user.id, l.id]);
  else await db.one('delete from live_reminders where user_id = $1 and session_id = $2', [user.id, l.id]);
}));

// ---- Teachers ----
const forStaff = async (db: Db, user: User, lid: string) => {
  const l = await db.one(`select l.*, ${STATE} as state, c.grade, c.section from live_sessions l join classes c on c.id = l.class_id where l.id = $1 for update of l`, [lid]);
  if (!l) throw notFound();
  await canTeach(db, user, l.class_id, l.subject_id);
  return l;
};
live.get('/teach/live', route(STAFF, async ({ user, db }) => {
  const scope = await teachingOf(db, user);
  return db.all(
    `select l.id, l.title, l.topic, l.starts_at as starts, l.ends_at as ends, ${STATE} as status, l.join_url, l.recording_url as recording, l.started_at, l.ended_at, c.grade, c.section, s.name as subject, t.name as teacher,
       (select count(*) from attendance a where a.session_id = l.id and a.first_joined is not null)::int as joined
     from live_sessions l join classes c on c.id = l.class_id join subjects s on s.id = l.subject_id join users t on t.id = l.teacher_id
     join unnest($1::uuid[], $2::uuid[]) x(class_id, subject_id) on x.class_id = l.class_id and x.subject_id = l.subject_id
     order by (l.status = 'live') desc, (${STATE} = 'scheduled') desc, case when ${STATE} = 'scheduled' then l.starts_at end, l.starts_at desc limit 100`, [scope.map((t) => t.class_id), scope.map((t) => t.subject_id)]);
}));
live.post('/teach/live', route(STAFF, async ({ req, user, db }) => {
  const b = body(req, z.object({
    classId: z.uuid('Choose a class.'), subjectId: z.uuid('Choose a subject.'), title: z.string().trim().min(3, 'Write a title.').max(200), topic: z.string().trim().max(200),
    starts: z.coerce.date('Choose a start time.'), minutes: z.number().int().min(10, 'A class is at least 10 minutes.').max(300), link: z.string().trim().max(1000),
  }));
  await canTeach(db, user, b.classId, b.subjectId);
  if (b.starts.getTime() < Date.now() - 5 * 60_000) throw new Fail(400, 'Choose a start time in the future.', 'invalid');
  const l = (await db.one(
    'insert into live_sessions (class_id, subject_id, teacher_id, title, topic, starts_at, ends_at, join_url) values ($1, $2, $3, $4, $5, $6, $6::timestamptz + make_interval(mins => $7), $8) returning id',
    [b.classId, b.subjectId, user.id, b.title, b.topic, b.starts, b.minutes, checkLink(user, b.link)]))!;
  await notify(db, await classStudents(db, [b.classId]), { type: 'live', title: 'Live class scheduled', body: `${b.title}, ${dateText(b.starts, user.timezone)}`, link: `/live/${l.id}`, key: `live:${l.id}` });
  return l;
}));
live.post('/teach/live/:id/:action', route(STAFF, async ({ req, user, db }) => {
  const l = await forStaff(db, user, id(req));
  const wrong = () => new Fail(409, 'This class has already changed. Refresh the page.', 'stale');
  const students = () => classStudents(db, [l.class_id]);
  switch (req.params.action) {
    case 'start':
      if (l.state !== 'scheduled') throw wrong();
      if (l.starts_at.getTime() - Date.now() > 30 * 60_000) throw new Fail(409, 'You can start a class up to 30 minutes early.', 'early');
      await db.one(`update live_sessions set status = 'live', started_at = now() where id = $1`, [l.id]);
      await notify(db, await students(), { type: 'live', title: 'Your class is live', body: l.title, link: `/live/${l.id}`, key: `live-now:${l.id}` });
      break;
    case 'end':
      if (l.state !== 'live') throw wrong();
      await db.one(`update live_sessions set status = 'ended', ended_at = now() where id = $1`, [l.id]);
      break;
    case 'cancel':
      if (l.state !== 'scheduled') throw wrong();
      await db.one(`update live_sessions set status = 'cancelled' where id = $1`, [l.id]);
      await notify(db, await students(), { type: 'live', title: 'Live class cancelled', body: `${l.title}, ${dateText(l.starts_at, user.timezone)}`, link: '/live', key: `live-off:${l.id}` });
      break;
    case 'recording': {
      if (l.state !== 'ended') throw wrong();
      const b = body(req, z.object({ link: z.string().trim().max(1000) }));
      await db.one('update live_sessions set recording_url = $2 where id = $1', [l.id, b.link ? checkLink(user, b.link) : null]);
      break;
    }
    default: throw notFound();
  }
  await audit(db, user.id, `live.${req.params.action}`, l.id);
}));
live.get('/teach/live/:id/attendance', route(STAFF, async ({ req, user, db }) => {
  const l = await forStaff(db, user, id(req));
  const students = await db.all(`select u.id, u.name, u.roll_no, a.first_joined as joined, a.joins, a.teacher_mark as mark from users u left join attendance a on a.user_id = u.id and a.session_id = $1 where u.class_id = $2 and u.role = 'student' and u.active order by u.name`, [l.id, l.class_id]);
  const late = (l.started_at?.getTime() ?? 0) + (user.settings.liveLateMinutes ?? 10) * 60_000;
  return { id: l.id, title: l.title, status: l.state, starts: l.starts_at, startedAt: l.started_at, students: students.map((s) => ({ ...s, shown: s.mark ?? (!s.joined ? 'absent' : s.joined.getTime() > late ? 'late' : 'present') })) };
}));
live.put('/teach/live/:id/attendance/:student', route(STAFF, async ({ req, user, db }) => {
  const b = body(req, z.object({ mark: z.enum(['present', 'late', 'absent']).nullable() }));
  const l = await forStaff(db, user, id(req));
  if (l.state !== 'live' && l.state !== 'ended') throw new Fail(409, 'Attendance opens when the class starts.', 'not_live');
  const s = await db.one(`select id from users where id = $1 and class_id = $2 and role = 'student'`, [id(req, 'student'), l.class_id]);
  if (!s) throw notFound();
  await db.one('insert into attendance (session_id, user_id, teacher_mark, marked_by) values ($1, $2, $3, $4) on conflict (session_id, user_id) do update set teacher_mark = excluded.teacher_mark, marked_by = excluded.marked_by', [l.id, s.id, b.mark, user.id]);
  await audit(db, user.id, 'attendance.marked', l.id, { student: s.id, mark: b.mark });
}));
