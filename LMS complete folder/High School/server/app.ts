import { existsSync } from 'node:fs';
import path from 'node:path';
import express from 'express';
import { ROOT, config } from './config';
import { shared } from './db';
import { Fail, headers, onError, open, sameSite } from './http';
import { assignments } from './routes/assignments';
import { auth } from './routes/auth';
import { certificates } from './routes/certificates';
import { exams } from './routes/exams';
import { learning } from './routes/learning';
import { live } from './routes/live';
import { lumi } from './routes/lumi';
import { notifications } from './routes/notifications';
import { teach } from './routes/teach';
import { teachExams } from './routes/teach-exams';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.use(headers);

  const api = express.Router();
  api.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  api.use(sameSite);
  api.use(express.json({ limit: '300kb' }));
  api.get('/health', open(async () => { await shared.one('select 1'); return { ok: true }; }));
  api.use('/auth', auth);
  for (const r of [learning, exams, assignments, live, lumi, notifications, certificates, teach, teachExams]) api.use(r);
  api.use(() => { throw new Fail(404, 'That item is not available.', 'not_found'); });
  app.use('/api', api);

  // In production this server also serves the built site, so there is one address and no cross-site access.
  const dist = path.join(ROOT, 'dist');
  if (existsSync(dist)) app.use(express.static(dist, { setHeaders: (res, file) => { if (file.includes(`${path.sep}assets${path.sep}`)) res.set('Cache-Control', 'public, max-age=31536000, immutable'); } }));
  app.use(onError);
  return app;
}
