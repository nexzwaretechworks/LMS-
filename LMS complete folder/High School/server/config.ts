import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const envFile = process.env.ENV_FILE ?? path.join(ROOT, 'server', '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const env = process.env;
const production = env.NODE_ENV === 'production';
const need = (k: string) => {
  const v = env[k];
  if (!v) throw new Error(`${k} is not set. Copy server/.env.example to server/.env and fill it in.`);
  return v;
};

/** Read lazily: setup commands run before every value exists. */
export const config = {
  production,
  port: Number(env.PORT ?? 4000),
  /** Address students open. Used in certificate QR codes, e-mail links and the origin check. */
  publicUrl: (env.PUBLIC_URL ?? 'http://localhost:5173').replace(/\/$/, ''),
  /** Number of proxies in front of the server, so rate limits see the visitor's real address. */
  trustProxy: Number(env.TRUST_PROXY ?? 0),
  school: env.SCHOOL ?? 'demo',
  /** Student whose dashboard opens without a login. Blank means everyone must log in. */
  openStudent: env.OPEN_STUDENT ?? '',
  get databaseUrl() { return need('DATABASE_URL'); },
  get ownerUrl() { return need('DATABASE_OWNER_URL'); },
  get adminUrl() { return need('DATABASE_ADMIN_URL'); },
  get certificateSecret() { return need('CERTIFICATE_SECRET'); },
  storage: path.resolve(ROOT, env.STORAGE_DIR ?? 'storage'),
  sessionHours: Number(env.SESSION_HOURS ?? 12),
  idleMinutes: Number(env.SESSION_IDLE_MINUTES ?? 120),
  smtpUrl: env.SMTP_URL ?? '',
  mailFrom: env.MAIL_FROM ?? '',
  clamav: env.CLAMAV_HOST ?? '',
  anthropicKey: env.ANTHROPIC_API_KEY ?? '',
  lumiModel: env.LUMI_MODEL ?? 'claude-opus-5-5',
  speechUrl: env.SPEECH_URL ?? '',
  speechKey: env.SPEECH_KEY ?? '',
  speechModel: env.SPEECH_MODEL ?? 'whisper-1',
};
