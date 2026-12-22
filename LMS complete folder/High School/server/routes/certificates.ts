import { Router } from 'express';
import QRCode from 'qrcode';
import { z } from 'zod';
import { awardCertificate } from '../certificates';
import { config } from '../config';
import { shared, type Db } from '../db';
import { Fail, STAFF, STUDENT, audit, body, id, limit, notFound, open, route, type User } from '../http';
import { teachingOf } from '../scope';
import { same, signCertificate } from '../security';

export const certificates = Router();

certificates.get('/certificates/:code/qr', route(STUDENT, async ({ req, user, db }) => {
  const c = await db.one('select public_id from certificates where public_id = $1 and user_id = $2 and revoked_at is null', [req.params.code, user.id]);
  if (!c) throw notFound();
  const url = `${config.publicUrl}/#/verify/${c.public_id}`;
  return { url, image: await QRCode.toDataURL(url, { margin: 1, width: 300, errorCorrectionLevel: 'M' }) };
}));

/** Public. Shows only what is printed on the certificate. */
certificates.get('/public/certificates/:code', open(async (req) => {
  await limit(`verify:${req.ip}`, 30, 300);
  const code = String(req.params.code).trim().toUpperCase();
  if (!/^LU(-[2-9A-Z]{4}){3}$/.test(code)) return { result: 'not_found' };
  const c = await shared.one<any>('select * from check_certificate($1)', [code]);
  // A record whose details no longer match its signature was changed outside the app, so it is not genuine.
  if (!c || !same(c.signature, signCertificate(c))) return { result: 'not_found' };
  if (c.revoked_at) return { result: 'withdrawn', on: c.revoked_at };
  return { result: 'valid', id: c.public_id, holder: c.holder, title: c.title, date: c.issued_on, school: c.school };
}));

// ---- Teachers: only students in the classes they teach ----
certificates.get('/teach/students', route(STAFF, async ({ user, db }) => {
  const ids = [...new Set((await teachingOf(db, user)).map((t) => t.class_id))];
  return db.all(
    `select u.id, u.name, u.login_id, u.roll_no, c.grade, c.section,
       (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'code', x.public_id, 'title', x.title, 'date', x.issued_on, 'revoked', x.revoked_at is not null) order by x.issued_on desc), '[]') from certificates x where x.user_id = u.id) as certificates
     from users u join classes c on c.id = u.class_id where u.role = 'student' and u.active and c.id = any($1::uuid[]) order by c.grade, c.section, u.name`, [ids]);
}));
const student = async (db: Db, user: User, sid: string) => {
  const s = await db.one(`select id, class_id from users where id = $1 and role = 'student'`, [sid]);
  if (!s || !(await teachingOf(db, user)).some((t) => t.class_id === s.class_id)) throw notFound();
  return s;
};
certificates.post('/teach/students/:id/certificates', route(STAFF, async ({ req, user, db }) => {
  const b = body(req, z.object({ title: z.string().trim().min(3, 'Write what the certificate is for.').max(120) }));
  const s = await student(db, user, id(req));
  const made = await awardCertificate(db, s.id, `manual:${b.title.toLowerCase()}`, b.title, user.timezone, user.id);
  if (!made) throw new Fail(409, 'This student already has that certificate.', 'duplicate');
  await audit(db, user.id, 'certificate.issued', made.id);
}));
certificates.post('/teach/certificates/:id/revoke', route(STAFF, async ({ req, user, db }) => {
  const b = body(req, z.object({ reason: z.string().trim().min(5, 'Write the reason.').max(500) }));
  const c = await db.one('select id, user_id from certificates where id = $1 and revoked_at is null', [id(req)]);
  if (!c) throw notFound();
  await student(db, user, c.user_id);
  await db.one('update certificates set revoked_at = now(), revoke_reason = $2 where id = $1', [c.id, b.reason]);
  await audit(db, user.id, 'certificate.revoked', c.id, { reason: b.reason });
}));
