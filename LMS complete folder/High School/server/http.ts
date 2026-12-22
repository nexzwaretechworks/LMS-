import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { config } from './config';
import { inSchool, shared, type Db } from './db';
import { hashToken } from './security';

/** An error whose message is safe and useful to show to the person using the app. */
export class Fail extends Error {
  constructor(public status: number, message: string, public code = 'error') { super(message); }
}
export const notFound = () => new Fail(404, 'That item is not available.', 'not_found');

export type Role = 'student' | 'teacher' | 'admin';
export interface User {
  id: string; tenantId: string; role: Role; name: string; loginId: string;
  classId: string | null; mustChange: boolean; wellbeingLead: boolean; timezone: string; settings: Record<string, any>; session: string;
}
export interface Ctx { req: Request; res: Response; user: User; db: Db }
export const COOKIE = 'lms_session';

export function readCookie(req: Request, name: string) {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const i = part.indexOf('=');
    if (part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return '';
}

async function currentUser(req: Request): Promise<User> {
  const token = readCookie(req, COOKIE);
  const out = new Fail(401, 'Please log in.', 'signed_out');
  if (!token) throw out;
  const hash = hashToken(token);
  const s = await shared.one(
    `update sessions s set last_seen = now() from tenants t
     where s.token_hash = $1 and s.expires_at > now() and s.last_seen > now() - make_interval(mins => $2) and t.id = s.tenant_id
     returning s.user_id, s.tenant_id, t.timezone, t.settings`, [hash, config.idleMinutes]);
  if (!s) throw out;
  const u = await inSchool(s.tenant_id, (db) => db.one('select * from users where id = $1 and active', [s.user_id]));
  if (!u) throw out;
  return {
    id: u.id, tenantId: u.tenant_id, role: u.role, name: u.name, loginId: u.login_id, classId: u.class_id,
    mustChange: u.must_change, wellbeingLead: u.wellbeing_lead, timezone: s.timezone, settings: s.settings, session: hash,
  };
}

const allow = async (req: Request, roles: Role[], duringChange: boolean) => {
  const user = await currentUser(req);
  if (!roles.includes(user.role)) throw new Fail(403, 'Your account cannot open this.', 'forbidden');
  if (user.mustChange && !duringChange) throw new Fail(403, 'Choose a new password first.', 'must_change');
  return user;
};
export const ANY: Role[] = ['student', 'teacher', 'admin'];
export const STUDENT: Role[] = ['student'];
export const STAFF: Role[] = ['teacher', 'admin'];

type Out = unknown;
const send = (res: Response, out: Out) => { if (!res.headersSent) res.json(out ?? { ok: true }); };

/** Signed-in route. The whole handler is one transaction limited to the user's school. */
export const route = (roles: Role[], fn: (c: Ctx) => Promise<Out>, duringChange = false) => async (req: Request, res: Response) => {
  const user = await allow(req, roles, duringChange);
  send(res, await inSchool(user.tenantId, (db) => fn({ req, res, user, db })));
};
/** For uploads and calls to outside services, which must not hold a transaction open. */
export const slowRoute = (roles: Role[], fn: (c: Omit<Ctx, 'db'> & { tx: <T>(f: (db: Db) => Promise<T>) => Promise<T> }) => Promise<Out>) =>
  async (req: Request, res: Response) => {
    const user = await allow(req, roles, false);
    send(res, await fn({ req, res, user, tx: (f) => inSchool(user.tenantId, f) }));
  };
export const open = (fn: (req: Request, res: Response) => Promise<Out>) => async (req: Request, res: Response) => send(res, await fn(req, res));

export function body<T extends z.ZodType>(req: Request, schema: T): z.infer<T> {
  const r = schema.safeParse(req.body ?? {});
  if (r.success) return r.data;
  const i = r.error.issues[0];
  throw new Fail(400, i.code === 'custom' || i.message.endsWith('.') ? i.message : `Check ${i.path.join(' ') || 'the form'} and try again.`, 'invalid');
}
export const id = (req: Request, name = 'id') => {
  const v = String(req.params[name]);
  if (!z.uuid().safeParse(v).success) throw notFound();
  return v;
};

/** Counted in the database, so the limit holds across several servers. */
export async function limit(key: string, max: number, seconds: number) {
  const r = (await shared.one(
    `insert into rate_limits as r (key, hits, resets_at) values ($1, 1, now() + make_interval(secs => $2))
     on conflict (key) do update set hits = case when r.resets_at < now() then 1 else r.hits + 1 end,
       resets_at = case when r.resets_at < now() then excluded.resets_at else r.resets_at end returning hits`, [key, seconds]))!;
  if (r.hits > max) throw new Fail(429, 'Too many tries. Please wait a few minutes.', 'too_many');
}

export const audit = (db: Db, userId: string | null, action: string, target = '', detail: object = {}) =>
  db.one('insert into audit_log (user_id, action, target, detail) values ($1, $2, $3, $4)', [userId, action, target, JSON.stringify(detail)]);

export function headers(_req: Request, res: Response, next: NextFunction) {
  res.set({
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=()',
    ...(config.publicUrl.startsWith('https:') ? { 'Strict-Transport-Security': 'max-age=31536000' } : {}),
  });
  next();
}

/** Other websites cannot send this header or our origin, so they cannot act as a signed-in student. */
export function sameSite(req: Request, _res: Response, next: NextFunction) {
  if (req.method === 'GET' || req.method === 'HEAD') return next();
  const origin = req.headers.origin;
  if (req.headers['x-lms'] !== '1' || (origin && origin !== config.publicUrl)) throw new Fail(403, 'This request did not come from the LMS.', 'cross_site');
  next();
}

export function onError(e: any, req: Request, res: Response, _next: NextFunction) {
  if (res.headersSent) { res.destroy(); return; }
  if (e instanceof Fail) { res.status(e.status).json({ error: e.message, code: e.code }); return; }
  if (e?.type === 'entity.too.large') { res.status(413).json({ error: 'That is too large.', code: 'too_large' }); return; }
  if (e?.type === 'entity.parse.failed') { res.status(400).json({ error: 'Check the form and try again.', code: 'invalid' }); return; }
  // Route and reason only: request bodies can hold passwords and students' work.
  console.error(`${req.method} ${req.path}:`, e);
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.', code: 'server' });
}
