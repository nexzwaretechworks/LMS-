import { readDb, useDemoDb, writeDb } from '@/store/demoDb';
import type { LoginResult, Session, Settings, SuperAdmin } from '@/types';
import { PASSWORD_RULES } from '@/utils/validation';
import { endpoint, assertEmailFree, find, log, Problem } from '../http';

const tickets = new Map<string, string>();

function openSession(id: string): Session {
  const now = new Date().toISOString();
  const user = writeDb((db) => {
    const admin = find(db.superAdmins, (a) => a.id === id, 'This account');
    admin.lastActive = now;
    return admin;
  });
  // A readable demo token. Real sessions must be issued by the backend.
  return { token: `demo.${id}`, user, signedInAt: now };
}

function checkNewPassword(password: string, current: string) {
  if (!PASSWORD_RULES.every((r) => r.test(password))) {
    throw new Problem(422, 'The new password does not meet the rules.');
  }
  if (password === current) throw new Problem(422, 'Choose a password you have not used before.');
}

export const accountHandlers = [
  endpoint(
    'post',
    '/auth/login',
    ({ body }): LoginResult => {
      const { userId, password } = body as { userId: string; password: string };
      const db = readDb();
      const wanted = userId.trim().toLowerCase();
      const admin = db.superAdmins.find(
        (a) => a.id.toLowerCase() === wanted || a.email.toLowerCase() === wanted,
      );
      const credential = admin && db.credentials[admin.id];
      if (!admin || !credential || credential.password !== password) {
        throw new Problem(400, 'The User ID or password is incorrect.');
      }
      if (admin.status !== 'active') {
        throw new Problem(403, 'This account is deactivated. Ask another Super Admin to activate it.');
      }
      if (credential.temporary) {
        const ticket = crypto.randomUUID();
        tickets.set(ticket, admin.id);
        return { kind: 'password_change', ticket, name: admin.name };
      }
      return { kind: 'session', session: openSession(admin.id) };
    },
    { public: true },
  ),
  endpoint(
    'post',
    '/auth/first-password',
    ({ body }): Session => {
      const { ticket, password } = body as { ticket: string; password: string };
      const id = tickets.get(ticket);
      if (!id) throw new Problem(400, 'This step has timed out. Sign in again with the temporary password.');
      checkNewPassword(password, readDb().credentials[id].password);
      writeDb((db) => {
        db.credentials[id] = { password, temporary: false };
        log(
          db,
          find(db.superAdmins, (a) => a.id === id, 'This account'),
          'Security',
          'First-time password changed',
        );
      });
      tickets.delete(ticket);
      return openSession(id);
    },
    { public: true },
  ),
  // The answer is the same for known and unknown IDs, so it never reveals which accounts exist.
  endpoint('post', '/auth/forgot-password', () => ({ ok: true }), { public: true }),

  endpoint('put', '/me/password', ({ body, actor }) => {
    const { current, password } = body as { current: string; password: string };
    if (readDb().credentials[actor.id]?.password !== current) {
      throw new Problem(422, 'The current password is incorrect.');
    }
    checkNewPassword(password, current);
    writeDb((db) => {
      db.credentials[actor.id] = { password, temporary: false };
      log(db, actor, 'Security', 'Password changed');
    });
  }),
  endpoint('put', '/me', ({ body, actor }): SuperAdmin => {
    const input = body as Pick<SuperAdmin, 'name' | 'email' | 'mobile' | 'photoName'>;
    return writeDb((db) => {
      assertEmailFree(db, input.email, actor.id);
      const admin = find(db.superAdmins, (a) => a.id === actor.id, 'This account');
      Object.assign(admin, input);
      log(db, admin, 'Settings', 'Profile updated');
      return admin;
    });
  }),

  // Read by the login page too, so it needs no session.
  endpoint('get', '/settings', () => readDb().settings, { public: true }),
  endpoint('patch', '/settings', ({ body, actor }): Settings =>
    writeDb((db) => {
      const changes = body as Partial<Settings>;
      for (const key of Object.keys(changes) as (keyof Settings)[]) {
        Object.assign(db.settings[key], changes[key]);
      }
      log(db, actor, 'Settings', `Settings saved: ${Object.keys(changes).join(', ')}`);
      return db.settings;
    }),
  ),
  endpoint('post', '/demo/reset', ({ actor }): SuperAdmin => {
    useDemoDb.getState().reset();
    return find(readDb().superAdmins, (a) => a.id === actor.id, 'This account');
  }),
];
