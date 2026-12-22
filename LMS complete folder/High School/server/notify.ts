import type { Db } from './db';
import { mailReady } from './mail';

export type NoteType = 'live' | 'assignment' | 'exam' | 'result' | 'reply' | 'weekly';
export const NOTE_TYPES: NoteType[] = ['live', 'assignment', 'exam', 'result', 'reply', 'weekly'];
export const defaultPref = (t: NoteType) => ({ in_app: t !== 'weekly', email: false });

interface Note { type: NoteType; title: string; body: string; link: string; key: string }

/** Records the notification and queues an e-mail, following each person's settings. Repeats of the same key are ignored. */
export async function notify(db: Db, userIds: string[], n: Note) {
  if (!userIds.length) return;
  const d = defaultPref(n.type);
  await db.all(
    `with p as (
       select u.id, u.email, coalesce(np.in_app, $7) as in_app, coalesce(np.email, $8) and $9 as by_mail
       from users u left join notification_prefs np on np.user_id = u.id and np.type = $2
       where u.id = any($1::uuid[]) and u.active
     ), n as (
       insert into notifications (user_id, type, title, body, link, key, in_app)
       select id, $2, $3, $4, $5, $6, in_app from p where in_app or (by_mail and email is not null)
       on conflict (user_id, key) do nothing returning id, user_id
     )
     insert into deliveries (notification_id, channel) select n.id, 'email' from n join p on p.id = n.user_id where p.by_mail and p.email is not null`,
    [userIds, n.type, n.title, n.body, n.link, n.key, d.in_app, d.email, mailReady()]);
}

export const classStudents = async (db: Db, classIds: string[]) =>
  (await db.all<{ id: string }>("select id from users where role = 'student' and active and class_id = any($1::uuid[])", [classIds])).map((u) => u.id);

export const dateText = (d: Date, timeZone: string) =>
  d.toLocaleString('en-GB', { timeZone, weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\b(am|pm)\b/, (x) => x.toUpperCase());
