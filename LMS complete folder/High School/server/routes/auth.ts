import { Router, type Response } from 'express';
import { z } from 'zod';
import { config } from '../config';
import { inSchool, shared, type Db } from '../db';
import { ANY, COOKIE, Fail, audit, body, limit, open, readCookie, route } from '../http';
import { mailReady, sendMail } from '../mail';
import { DUMMY_HASH, checkPassword, hashPassword, hashToken, newToken, passwordProblem } from '../security';

export const auth = Router();

const school = async () => {
  const t = await shared.one('select id, name from tenants where slug = $1', [config.school]);
  if (!t) throw new Fail(503, 'This school is not set up yet.', 'no_school');
  return t;
};
const findUser = (db: Db, login: string) =>
  db.one('select * from users where lower(login_id) = lower($1) or lower(email) = lower($1)', [login.trim()]);

const setCookie = (res: Response, value: string, maxAge: number) =>
  res.cookie(COOKIE, value, { httpOnly: true, sameSite: 'lax', secure: config.publicUrl.startsWith('https:'), path: '/api', maxAge });

async function startSession(res: Response, tenantId: string, userId: string, agent = '') {
  const token = newToken();
  await shared.one(
    `insert into sessions (token_hash, tenant_id, user_id, user_agent, expires_at) values ($1, $2, $3, $4, now() + make_interval(hours => $5))`,
    [hashToken(token), tenantId, userId, agent.slice(0, 200), config.sessionHours]);
  setCookie(res, token, config.sessionHours * 3600_000);
}

auth.get('/config', open(async () => ({ school: (await school()).name, email: mailReady() })));

auth.post('/login', open(async (req, res) => {
  const b = body(req, z.object({ login: z.string().min(1, 'Enter your ID or email.').max(200), password: z.string().min(1, 'Enter your password.').max(500) }));
  const t = await school();
  await limit(`login-ip:${req.ip}`, 60, 300);
  // Counted for every ID, real or not, so the reply never shows which IDs exist.
  const key = `login:${t.id}:${b.login.trim().toLowerCase()}`;
  await limit(key, 6, 900);
  const u = await inSchool(t.id, (db) => findUser(db, b.login));
  const ok = await checkPassword(b.password, u?.password_hash ?? DUMMY_HASH);
  if (!u || !ok || !u.active) {
    if (u) await inSchool(t.id, (db) => audit(db, u.id, 'login.failed'));
    throw new Fail(401, 'That ID or password is not right. Please try again.', 'bad_login');
  }
  await shared.one('delete from rate_limits where key = $1', [key]);
  const old = readCookie(req, COOKIE);
  if (old) await shared.one('delete from sessions where token_hash = $1', [hashToken(old)]);
  await startSession(res, t.id, u.id, req.headers['user-agent']);
  await inSchool(t.id, (db) => audit(db, u.id, 'login'));
  return { role: u.role, mustChange: u.must_change };
}));

/** Opens one student's dashboard without a login. Off unless OPEN_STUDENT is set, and never for staff. */
auth.post('/open', open(async (req, res) => {
  if (!config.openStudent) throw new Fail(404, 'Please log in.', 'login_needed');
  const t = await school();
  await limit(`open-ip:${req.ip}`, 60, 300);
  const u = await inSchool(t.id, (db) => db.one("select id from users where lower(login_id) = lower($1) and role = 'student' and active", [config.openStudent]));
  if (!u) throw new Fail(503, 'The student set in OPEN_STUDENT was not found.', 'no_student');
  await startSession(res, t.id, u.id, req.headers['user-agent']);
  await inSchool(t.id, (db) => audit(db, u.id, 'login.open'));
}));

auth.post('/logout', open(async (req, res) => {
  const token = readCookie(req, COOKIE);
  if (token) await shared.one('delete from sessions where token_hash = $1', [hashToken(token)]);
  setCookie(res, '', 0);
}));

auth.get('/me', route(ANY, async ({ user }) => ({ name: user.name, loginId: user.loginId, role: user.role, mustChange: user.mustChange, wellbeingLead: user.wellbeingLead }), true));

auth.post('/password', route(ANY, async ({ req, res, user, db }) => {
  const b = body(req, z.object({ current: z.string().max(500), next: z.string().max(500) }));
  await limit(`password:${user.id}`, 8, 900);
  const u = (await db.one('select password_hash from users where id = $1', [user.id]))!;
  if (!(await checkPassword(b.current, u.password_hash))) throw new Fail(400, 'Your current password is not right.', 'bad_password');
  const problem = b.next === b.current ? 'Choose a password you have not used here before.' : passwordProblem(b.next, user.loginId);
  if (problem) throw new Fail(400, problem, 'weak_password');
  await db.one('update users set password_hash = $2, must_change = false where id = $1', [user.id, await hashPassword(b.next)]);
  await audit(db, user.id, 'password.changed');
  await shared.one('delete from sessions where user_id = $1', [user.id]);
  await startSession(res, user.tenantId, user.id, req.headers['user-agent']);
}, true));

auth.get('/sessions', route(ANY, async ({ user }) =>
  (await shared.all('select token_hash, user_agent, created_at, last_seen from sessions where user_id = $1 and expires_at > now() order by last_seen desc', [user.id]))
    .map((s) => ({ device: s.user_agent, since: s.created_at, lastSeen: s.last_seen, current: s.token_hash === user.session }))));
auth.post('/sessions/end-others', route(ANY, async ({ user, db }) => {
  await shared.one('delete from sessions where user_id = $1 and token_hash <> $2', [user.id, user.session]);
  await audit(db, user.id, 'sessions.ended');
}));

auth.post('/reset-request', open(async (req) => {
  const b = body(req, z.object({ login: z.string().min(1, 'Enter your ID or email.').max(200) }));
  const t = await school();
  await limit(`reset-ip:${req.ip}`, 20, 900);
  await limit(`reset:${t.id}:${b.login.trim().toLowerCase()}`, 3, 900);
  if (!mailReady()) throw new Fail(503, 'Email is not connected yet. Ask your teacher to reset your password.', 'no_email');
  const u = await inSchool(t.id, (db) => findUser(db, b.login));
  if (u?.email && u.active) {
    const token = newToken();
    await shared.one("insert into password_resets (token_hash, tenant_id, user_id, expires_at) values ($1, $2, $3, now() + interval '30 minutes')", [hashToken(token), t.id, u.id]);
    // Not awaited, so the reply takes the same time whether or not the account exists.
    sendMail(u.email, `Reset your ${t.name} password`, `Open this link to choose a new password. It works once and expires in 30 minutes.\n\n${config.publicUrl}/#/reset-password?token=${token}\n\nIf you did not ask for this, ignore this email.`)
      .catch((e) => console.error('Reset email failed:', e.message));
  }
}));

auth.post('/reset', open(async (req) => {
  const b = body(req, z.object({ token: z.string().max(200), password: z.string().max(500) }));
  await limit(`reset-ip:${req.ip}`, 20, 900);
  const bad = new Fail(400, 'This link has expired or was already used. Ask for a new one.', 'bad_link');
  const r = await shared.one('select * from password_resets where token_hash = $1 and used_at is null and expires_at > now()', [hashToken(b.token)]);
  if (!r) throw bad;
  await inSchool(r.tenant_id, async (db) => {
    const u = await db.one('select login_id from users where id = $1 and active', [r.user_id]);
    if (!u) throw bad;
    const problem = passwordProblem(b.password, u.login_id);
    if (problem) throw new Fail(400, problem, 'weak_password');
    if (!(await db.one('update password_resets set used_at = now() where token_hash = $1 and used_at is null returning 1 as ok', [r.token_hash]))) throw bad;
    await db.one('update users set password_hash = $2, must_change = false where id = $1', [r.user_id, await hashPassword(b.password)]);
    await db.one('delete from sessions where user_id = $1', [r.user_id]);
    await audit(db, r.user_id, 'password.reset');
  });
}));
