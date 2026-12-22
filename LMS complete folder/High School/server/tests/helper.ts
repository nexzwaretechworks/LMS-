/**
 * Runs the real app against a throwaway database. Outside services (AI, speech, e-mail, virus scanner) are small
 * local stand-ins, so the tests prove what we send and how we handle replies, not the services themselves.
 */
import assert from 'node:assert/strict';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import net, { type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';

const storage = mkdtempSync(path.join(tmpdir(), 'lms-test-'));
const read = async (req: IncomingMessage) => { const b: Buffer[] = []; for await (const c of req) b.push(c as Buffer); return Buffer.concat(b); };
const listen = (s: Server | net.Server) => new Promise<number>((ok) => s.listen(0, '127.0.0.1', () => ok((s.address() as AddressInfo).port)));

/** What the stand-ins received, and what they should answer next. */
export const outside = { ai: [] as any[], aiReply: {} as any, aiStop: 'end_turn', aiStatus: 200, mail: [] as string[], speech: 'What is HCF?' };
const ai = createServer(async (req, res) => {
  outside.ai.push(JSON.parse((await read(req)).toString()));
  res.writeHead(outside.aiStatus, { 'content-type': 'application/json' });
  res.end(JSON.stringify(outside.aiStatus !== 200 ? { type: 'error', error: { type: 'api_error', message: 'stand-in failure' } }
    : { id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-5', stop_reason: outside.aiStop, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 }, content: outside.aiStop === 'refusal' ? [] : [{ type: 'text', text: JSON.stringify(outside.aiReply) }] }));
});
const speech = createServer(async (req, res) => { await read(req); res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ text: outside.speech })); });
const scanner = net.createServer((s) => { let d = Buffer.alloc(0); s.on('error', () => {}); s.on('data', (x: Buffer) => { d = Buffer.concat([d, x]); if (d.subarray(-4).equals(Buffer.alloc(4))) s.end(d.includes('TEST-VIRUS') ? 'stream: Test FOUND\0' : 'stream: OK\0'); }); });
const smtp = net.createServer((s) => {
  let data = false, text = '';
  s.on('error', () => {});
  s.write('220 test\r\n');
  s.on('data', (d) => {
    const t = d.toString();
    if (data) { text += t; if (text.endsWith('\r\n.\r\n')) { outside.mail.push(text); text = ''; data = false; s.write('250 ok\r\n'); } return; }
    for (const line of t.split('\r\n').filter(Boolean)) {
      if (/^DATA/i.test(line)) { data = true; s.write('354 go\r\n'); } else if (/^QUIT/i.test(line)) s.end('221 bye\r\n'); else s.write('250 ok\r\n');
    }
  });
});

// The app's settings are read when it loads, so they are set first.
await import('../config');
for (const k of ['DATABASE_OWNER_URL', 'DATABASE_URL']) { const u = new URL(process.env[k]!); u.pathname = '/lms_test'; process.env[k] = u.toString(); }
const { config } = await import('../config');
process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${await listen(ai)}`;
Object.assign(config, {
  storage, school: 'demo', publicUrl: 'http://lms.test', anthropicKey: 'test', speechUrl: `http://127.0.0.1:${await listen(speech)}/v1/audio/transcriptions`,
  smtpUrl: `smtp://127.0.0.1:${await listen(smtp)}?ignoreTLS=true`, mailFrom: 'lms@lms.test', clamav: `127.0.0.1:${await listen(scanner)}`,
});
export { config };

const pg = (await import('pg')).default;
const admin = new pg.Client({ connectionString: config.adminUrl });
await admin.connect();
await admin.query('drop database if exists lms_test with (force)');
const { migrate, setup } = await import('../migrate');
await setup();
await migrate();

/** Reaches past the app to set up a situation, for example an exam whose time has run out. */
export const owner = new pg.Client({ connectionString: config.ownerUrl });
await owner.connect();
export const sql = async (q: string, a: unknown[] = []) => (await owner.query(q, a)).rows as any[];
const raw = { all: sql, one: async (q: string, a: unknown[] = []) => (await sql(q, a))[0] } as any;
const seed = await import('../seed');
await sql('begin');
await seed.seedDemo(raw);
await sql('commit');
// A second school with the same IDs, to prove schools cannot see each other.
await sql('begin');
await seed.addSchool(raw, 'other', 'Other School');
await seed.addClass(raw, 10, 'A');
await seed.addUser(raw, { login: 'LU10-045', name: 'Other Student', role: 'student', class: '10-A', password: seed.DEMO_PASSWORD });
await seed.addUser(raw, { login: 'T-PRIYA', name: 'Other Teacher', role: 'teacher', teaches: '10-A maths', password: seed.DEMO_PASSWORD });
await sql('commit');

const { createApp } = await import('../app');
export const { runJobs } = await import('../jobs');
const { pool, shared, sharedPool } = await import('../db');
void shared;
const server = createServer(createApp());
const base = `http://127.0.0.1:${await listen(server)}/api`;

export const PASSWORD = seed.DEMO_PASSWORD;
export class Person {
  cookie = '';
  async call(method: string, url: string, body?: unknown, headers: Record<string, string> = {}) {
    const bytes = Buffer.isBuffer(body);
    const r = await fetch(base + url, { method, headers: { 'x-lms': '1', cookie: this.cookie, ...(body !== undefined && !bytes ? { 'content-type': 'application/json' } : {}), ...headers }, body: body === undefined ? undefined : bytes ? new Uint8Array(body) : JSON.stringify(body) });
    const set = r.headers.get('set-cookie');
    if (set) this.cookie = set.split(';')[0];
    const type = r.headers.get('content-type') ?? '';
    const data: any = type.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer());
    return { status: r.status, data, headers: r.headers };
  }
  async ok(method: string, url: string, body?: unknown, headers?: Record<string, string>) {
    const r = await this.call(method, url, body, headers);
    assert.equal(r.status, 200, `${method} ${url}: ${r.status} ${JSON.stringify(r.data)}`);
    return r.data;
  }
  async fails(status: number, method: string, url: string, body?: unknown, headers?: Record<string, string>) {
    const r = await this.call(method, url, body, headers);
    assert.equal(r.status, status, `${method} ${url}: expected ${status}, got ${r.status} ${JSON.stringify(r.data)}`);
    return r.data;
  }
}
export async function signIn(login: string, school = 'demo') {
  config.school = school;
  const p = new Person();
  await p.ok('POST', '/auth/login', { login, password: PASSWORD });
  config.school = 'demo';
  return p;
}
export async function finish() {
  await new Promise((ok) => server.close(ok));
  await Promise.all([pool.end(), sharedPool.end(), owner.end()]);
  await admin.query('drop database if exists lms_test with (force)');
  await admin.end();
  for (const s of [ai, speech, scanner, smtp]) s.close();
  rmSync(storage, { recursive: true, force: true });
}
/** A small valid PDF with one line of text on each page. */
export function makePdf(pages: string[]) {
  const objs = ['<</Type/Catalog/Pages 2 0 R>>', `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}]>>`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];
  pages.forEach((t, i) => { const s = `BT /F1 18 Tf 40 700 Td (${t}) Tj ET`; objs.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F1 3 0 R>>>>/Contents ${5 + i * 2} 0 R>>`, `<</Length ${s.length}>>stream\n${s}\nendstream`); });
  let out = '%PDF-1.4\n';
  const at = objs.map((o, i) => { const p = out.length; out += `${i + 1} 0 obj${o}endobj\n`; return p; });
  const x = out.length;
  return Buffer.from(`${out}xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`, 'latin1');
}
export const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
