import { config } from './config';
import { inSchool, shared, type Db } from './db';
import { mailReady, sendMail } from './mail';
import { dateText, notify } from './notify';
import { GRACE, submitAttempt } from './routes/exams';

interface School { id: string; name: string; timezone: string; settings: Record<string, any> }

/** Work that must happen even when nobody has a page open. Every step is safe to repeat. */
async function schoolJobs(db: Db, s: School) {
  // `skip locked`: if another server is already submitting this paper, leave it alone.
  for (const a of await db.all(`select id from attempts where status = 'in_progress' and deadline < now() - make_interval(secs => $1) limit 200 for update skip locked`, [GRACE])) await submitAttempt(db, a.id, 'timer');

  await db.one(`update live_sessions set status = 'ended', ended_at = ends_at where status = 'live' and ends_at < now() - interval '2 hours'`);
  for (const l of await db.all(
    `select l.id, l.title, l.starts_at, array_agg(r.user_id) as users from live_sessions l join live_reminders r on r.session_id = l.id
     where l.status = 'scheduled' and l.starts_at between now() and now() + make_interval(mins => $1) group by l.id`, [s.settings.liveReminderMinutes ?? 15])) {
    await notify(db, l.users, { type: 'live', title: 'Your class starts soon', body: `${l.title}, ${dateText(l.starts_at, s.timezone)}`, link: `/live/${l.id}`, key: `live-soon:${l.id}` });
  }
  for (const a of await db.all(
    `select a.id, a.title, a.due_at, array_agg(u.id) as users from assignments a join users u on u.class_id = a.class_id and u.role = 'student' left join submissions x on x.assignment_id = a.id and x.user_id = u.id
     where a.due_at between now() and now() + interval '24 hours' and a.created_at < now() - interval '1 hour' and coalesce(x.status, 'draft') in ('draft', 'returned') group by a.id`)) {
    await notify(db, a.users, { type: 'assignment', title: 'Assignment due soon', body: `${a.title}, ${dateText(a.due_at, s.timezone)}`, link: `/assignments/${a.id}`, key: `due:${a.id}` });
  }
  for (const e of await db.all(
    `select e.id, e.title, e.opens_at, e.closes_at, e.opens_at <= now() as open, array_agg(u.id) as users from exams e join exam_classes x on x.exam_id = e.id join users u on u.class_id = x.class_id and u.role = 'student'
     where e.status = 'published' and e.kind = 'exam' and e.closes_at > now() and e.opens_at < now() + interval '24 hours' and not exists (select 1 from attempts t where t.exam_id = e.id and t.user_id = u.id) group by e.id`)) {
    await notify(db, e.users, { type: 'exam', title: e.open ? 'Exam open now' : 'Exam within 24 hours', body: `${e.title}, ${e.open ? `closes ${dateText(e.closes_at, s.timezone)}` : dateText(e.opens_at, s.timezone)}`, link: `/exams/${e.id}`, key: `exam-${e.open ? 'open' : 'soon'}:${e.id}:${e.opens_at.getTime()}` });
  }
  const week = (await db.one(`select to_char(now() at time zone $1, 'IYYY-IW') as id, extract(isodow from now() at time zone $1) = 1 and extract(hour from now() at time zone $1) >= 7 as due`, [s.timezone]))!;
  if (week.due) {
    for (const u of await db.all(
      `select u.id, (select count(*) from chapter_completions where user_id = u.id and at > now() - interval '7 days')::int as chapters, (select count(distinct day) from activity where user_id = u.id and at > now() - interval '7 days')::int as days
       from users u join notification_prefs p on p.user_id = u.id and p.type = 'weekly' and (p.in_app or p.email) where u.role = 'student' and u.active`)) {
      await notify(db, [u.id], { type: 'weekly', title: 'Your weekly progress report', body: `Last week you learned on ${u.days} ${u.days === 1 ? 'day' : 'days'} and finished ${u.chapters} ${u.chapters === 1 ? 'chapter' : 'chapters'}.`, link: '/progress', key: `weekly:${week.id}` });
    }
  }
  if (s.settings.lumiRetentionDays) await db.one('delete from lumi_messages where created_at < now() - make_interval(days => $1)', [s.settings.lumiRetentionDays]);
}

/** One e-mail at a time, each claimed first, so a crash or a second server never sends it twice. */
async function sendEmails(s: School) {
  for (let i = 0; i < 100; i++) {
    const d = await inSchool(s.id, (db) => db.one(
      `update deliveries d set tries = d.tries + 1, next_try = now() + make_interval(mins => 5 * (d.tries + 1) * (d.tries + 1)) from notifications n, users u
       where n.id = d.notification_id and u.id = n.user_id and d.id = (select id from deliveries where status = 'waiting' and next_try <= now() order by next_try limit 1 for update skip locked)
       returning d.id, d.tries, u.email, u.active, n.title, n.body, n.link`));
    if (!d) return;
    let error: string | null = null;
    try {
      if (!d.email || !d.active) throw new Error('no address');
      await sendMail(d.email, d.title, `${d.body}\n\nOpen it: ${config.publicUrl}/#${d.link}\n\n${s.name}\nChange what you receive under Profile, Preferences.`);
    } catch (e) { error = (e as Error).message.slice(0, 300); }
    await inSchool(s.id, (db) => db.one(`update deliveries set status = $2, error = $3 where id = $1`, [d.id, !error ? 'sent' : d.tries >= 5 || error === 'no address' ? 'failed' : 'waiting', error]));
  }
}

export async function runJobs() {
  for (const s of await shared.all<School>('select id, name, timezone, settings from tenants')) {
    try {
      await inSchool(s.id, (db) => schoolJobs(db, s));
      if (mailReady()) await sendEmails(s);
    } catch (e) { console.error(`Background work for ${s.name}:`, e); }
  }
  await shared.one('delete from sessions where expires_at < now()');
  await shared.one('delete from rate_limits where resets_at < now()');
  await shared.one(`delete from password_resets where expires_at < now() - interval '1 day'`);
}

export function startJobs(seconds = 20) {
  let busy = false;
  const t = setInterval(async () => {
    if (busy) return;
    busy = true;
    await runJobs().catch((e) => console.error('Background work:', e.message));
    busy = false;
  }, seconds * 1000);
  return () => clearInterval(t);
}
