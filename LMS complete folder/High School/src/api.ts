/**
 * The only place pages get their data from. Everything is answered inside this browser by the local
 * data layer in src/mock, which keeps the school's data in localStorage. Nothing is sent over the network,
 * so the app works the same with or without a connection.
 */
import { Fail, handle, start } from './mock/server';
import { fileAddress } from './mock/store';

export class ApiError extends Error {
  constructor(public status: number, message: string, public code: string) { super(message); }
  /** Kept for the exam page. There is no server to lose, so this is never true. */
  get offline() { return this.status === 0; }
}

let onSignedOut: (code: string) => void = () => {};
export const whenSignedOut = (fn: (code: string) => void) => { onSignedOut = fn; };

function fail(e: unknown): ApiError {
  if (e instanceof ApiError) return e;
  if (e instanceof Fail) {
    const x = new ApiError(e.status, e.message, e.code);
    if (x.code === 'signed_out' || x.code === 'must_change') onSignedOut(x.code);
    return x;
  }
  console.error(e);
  return new ApiError(500, 'Something went wrong. Please try again.', 'error');
}

export async function call<T = any>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, body?: unknown, _keepalive = false): Promise<T> {
  try { return (await handle(method, url, body)) as T; } catch (e) { throw fail(e); }
}

/** Saves one file and reports how far it has got, from 0 to 1. */
export function upload<T = any>(url: string, file: Blob, onProgress: (f: number) => void): { done: Promise<T>; cancel: () => void } {
  let cancelled = false, stop = () => {};
  const done = new Promise<T>((ok, bad) => {
    stop = () => { cancelled = true; bad(new ApiError(-1, 'Upload cancelled.', 'cancelled')); };
    // Reading a file from disk is quick, so show a short, steady progress bar.
    let step = 0;
    const tick = () => {
      if (cancelled) return;
      step++;
      onProgress(Math.min(1, step / 5));
      if (step < 5) { setTimeout(tick, 60); return; }
      handle('POST', url, file).then((x) => { if (!cancelled) ok(x as T); }, (e) => { if (!cancelled) bad(fail(e)); });
    };
    setTimeout(tick, 60);
  });
  return { done, cancel: () => stop() };
}

/** The address of a saved file, for links, videos and the PDF reader. */
export const fileUrl = (id: string) => fileAddress(id);
export const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Please try again.');

// Loads the saved data as early as possible.
void start();
