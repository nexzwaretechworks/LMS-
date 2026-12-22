import { Router } from 'express';
import { z } from 'zod';
import { ANY, body, route } from '../http';
import { NOTE_TYPES } from '../notify';

export const notifications = Router();

notifications.get('/notifications', route(ANY, async ({ user, db }) => ({
  unread: (await db.one('select count(*)::int as n from notifications where user_id = $1 and in_app and read_at is null', [user.id]))!.n,
  items: await db.all('select id, type, title, body, link, created_at as at, read_at is not null as read from notifications where user_id = $1 and in_app order by created_at desc limit 100', [user.id]),
})));
notifications.post('/notifications/read', route(ANY, async ({ req, user, db }) => {
  const b = body(req, z.object({ ids: z.array(z.uuid()).max(200).optional() }));
  await db.one('update notifications set read_at = now() where user_id = $1 and read_at is null and ($2::uuid[] is null or id = any($2))', [user.id, b.ids ?? null]);
}));
notifications.put('/notifications/prefs', route(ANY, async ({ req, user, db }) => {
  const b = body(req, z.object({ type: z.enum(NOTE_TYPES as [string, ...string[]]), in_app: z.boolean(), email: z.boolean() }));
  await db.one('insert into notification_prefs (user_id, type, in_app, email) values ($1, $2, $3, $4) on conflict (user_id, type) do update set in_app = excluded.in_app, email = excluded.email', [user.id, b.type, b.in_app, b.email]);
}));
