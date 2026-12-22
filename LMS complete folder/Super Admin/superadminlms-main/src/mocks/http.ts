import { delay, http, HttpResponse, type HttpHandler } from 'msw';
import { readDb } from '@/store/demoDb';
import type { PermissionDef } from '@/config/permissions';
import type { ActivityEntry, DemoDb, SuperAdmin } from '@/types';
import { nextId } from '@/utils/ids';

/** Thrown by handlers to answer with an HTTP error. */
export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

interface Context {
  params: Record<string, string>;
  query: URLSearchParams;
  body: unknown;
  actor: SuperAdmin;
}

type Method = 'get' | 'post' | 'put' | 'patch';

const IS_TEST = import.meta.env.MODE === 'test';
let lastChange = 0;

/** 300–600 ms, so loading states are visible. Refreshes right after a save are quicker. */
async function latency(method: Method) {
  if (IS_TEST) return;
  const refresh = method === 'get' && Date.now() - lastChange < 1500;
  await delay(refresh ? 60 : 300 + Math.random() * 300);
}

function authenticate(request: Request): SuperAdmin | undefined {
  const id = request.headers.get('Authorization')?.replace('Bearer demo.', '');
  return readDb().superAdmins.find((a) => a.id === id && a.status === 'active');
}

/** Registers one mock endpoint with latency, demo authentication and error handling. */
export function endpoint<T>(
  method: Method,
  path: string,
  handler: (ctx: Context) => T,
  options: { public?: boolean } = {},
): HttpHandler {
  return http[method](`*/api${path}`, async ({ request, params }) => {
    await latency(method);
    if (request.headers.get('X-Mock-Error')) {
      return HttpResponse.json({ message: 'Simulated server error.' }, { status: 503 });
    }
    const actor = authenticate(request);
    if (!actor && !options.public) {
      return HttpResponse.json({ message: 'Your session has ended. Sign in again.' }, { status: 401 });
    }
    try {
      const result = handler({
        params: Object.fromEntries(
          Object.entries(params).map(([k, v]) => [k, decodeURIComponent(String(v))]),
        ),
        query: new URL(request.url).searchParams,
        body: method === 'get' ? null : await request.json().catch(() => ({})),
        actor: actor as SuperAdmin,
      });
      if (method !== 'get') lastChange = Date.now();
      return HttpResponse.json((result ?? { ok: true }) as object);
    } catch (error) {
      if (error instanceof Problem) {
        return HttpResponse.json({ message: error.message }, { status: error.status });
      }
      throw error;
    }
  });
}

export function find<T>(list: T[], test: (item: T) => boolean, label: string): T {
  const item = list.find(test);
  if (!item) throw new Problem(404, `${label} was not found.`);
  return item;
}

export function log(
  db: DemoDb,
  actor: SuperAdmin,
  module: string,
  text: string,
  links: Pick<ActivityEntry, 'schoolId' | 'creatorId' | 'adminId' | 'account'> = {},
) {
  db.activity.unshift({
    id: nextId('LOG-', db.activity.map((a) => a.id), 5), // prettier-ignore
    at: new Date().toISOString(),
    actorId: actor.id,
    actorName: actor.name,
    text,
    module,
    ...links,
  });
  db.activity.length = Math.min(db.activity.length, 300);
}

/** A full permission record from a request body. Every key must be there and be true or false. */
export function readPermissions<K extends string>(
  defs: PermissionDef<K>[],
  body: unknown,
): Record<K, boolean> {
  const input = (body ?? {}) as Record<string, unknown>;
  const out = {} as Record<K, boolean>;
  for (const { key } of defs) {
    if (typeof input[key] !== 'boolean') throw new Problem(422, `Permission ${key} must be on or off.`);
    out[key] = input[key];
  }
  return out;
}

/** "Reports access off, School settings on", or '' when nothing changed. */
export function permissionChanges<K extends string>(
  defs: PermissionDef<K>[],
  before: Record<K, boolean>,
  after: Record<K, boolean>,
) {
  return defs
    .filter((d) => before[d.key] !== after[d.key])
    .map((d) => `${d.title} ${after[d.key] ? 'on' : 'off'}`)
    .join(', ');
}

export function assertEmailFree(db: DemoDb, email: string, exceptId?: string) {
  const wanted = email.trim().toLowerCase();
  const accounts = [
    ...db.superAdmins,
    ...db.schoolAdmins,
    ...db.creators,
    ...db.teachers,
    ...db.parents.map((p) => ({ id: p.email, email: p.email })),
  ];
  if (accounts.some((a) => a.id !== exceptId && a.email.toLowerCase() === wanted)) {
    throw new Problem(409, `${email} already belongs to another account. Use a different email.`);
  }
}
