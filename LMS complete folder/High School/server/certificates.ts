import type { Db } from './db';
import { notify } from './notify';
import { newCertificateId, signCertificate } from './security';

/** Issues a certificate once per `key`. The name and title are copied and signed, so a later change is detected. */
export async function awardCertificate(db: Db, userId: string, key: string, title: string, timezone: string, issuedBy: string | null = null) {
  const u = (await db.one('select name, (now() at time zone $2)::date as today from users where id = $1', [userId, timezone]))!;
  const c = { public_id: newCertificateId(), holder: u.name as string, title, issued_on: u.today as string };
  const made = await db.one(
    `insert into certificates (public_id, user_id, key, holder, title, issued_on, signature, issued_by) values ($1, $2, $3, $4, $5, $6, $7, $8)
     on conflict (user_id, key) do nothing returning id, public_id`,
    [c.public_id, userId, key, c.holder, c.title, c.issued_on, signCertificate(c), issuedBy]);
  if (made) await notify(db, [userId], { type: 'result', title: 'You earned a certificate', body: title, link: '/achievements?tab=certificates', key: `cert:${made.id}` });
  return made;
}
