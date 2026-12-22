import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, open, readFile, rename, rm } from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { Request } from 'express';
import { config } from './config';
import { Fail } from './http';

type Kind = 'pdf' | 'docx' | 'image' | 'video';
const MB = 1024 * 1024;
const TYPES: Record<string, { mime: string; kind: Kind; ok: (b: Buffer) => boolean }> = {
  pdf: { mime: 'application/pdf', kind: 'pdf', ok: (b) => b.subarray(0, 5).toString('latin1') === '%PDF-' },
  docx: { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', kind: 'docx', ok: (b) => b.readUInt32BE(0) === 0x504b0304 },
  png: { mime: 'image/png', kind: 'image', ok: (b) => b.readUInt32BE(0) === 0x89504e47 },
  jpg: { mime: 'image/jpeg', kind: 'image', ok: (b) => b.readUIntBE(0, 3) === 0xffd8ff },
  webp: { mime: 'image/webp', kind: 'image', ok: (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' },
  mp4: { mime: 'video/mp4', kind: 'video', ok: (b) => b.subarray(4, 8).toString('latin1') === 'ftyp' },
  webm: { mime: 'video/webm', kind: 'video', ok: (b) => b.readUInt32BE(0) === 0x1a45dfa3 },
};

/** The type is decided by the first bytes of the file. The name and the browser's claim are not trusted. */
export function detect(head: Buffer, kinds: Kind[]) {
  const hit = head.length >= 12 ? Object.values(TYPES).find((t) => kinds.includes(t.kind) && t.ok(head)) : undefined;
  if (!hit) throw new Fail(415, kinds.includes('video') ? 'Use a PDF, MP4 or WebM file.' : kinds.includes('docx') ? 'Use a PDF, Word (.docx), JPG, PNG or WebP file.' : 'Use a JPG, PNG or WebP picture.', 'bad_type');
  return hit;
}

export const filePath = (tenantId: string, fileId: string) => path.join(config.storage, tenantId, fileId);
export const removeFile = (tenantId: string, fileId: string) => rm(filePath(tenantId, fileId), { force: true });

const cleanName = (raw: string) => {
  let n = raw;
  try { n = decodeURIComponent(raw); } catch { /* keep as sent */ }
  // eslint-disable-next-line no-control-regex
  return n.replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069"<>:|?*\\/]/g, '_').slice(-120) || 'file';
};

/** ClamAV INSTREAM. Returns true when clean. Throws if the scanner cannot be reached, so a file is never waved through. */
function scanClean(file: string): Promise<boolean> {
  const [host, port] = config.clamav.split(':');
  return new Promise((ok, bad) => {
    const s = net.connect(Number(port ?? 3310), host);
    let reply = '';
    s.setTimeout(60_000, () => s.destroy(new Error('timed out')));
    s.on('error', bad);
    s.on('data', (d) => { reply += d; });
    s.on('close', () => (reply.includes('OK') ? ok(true) : reply.includes('FOUND') ? ok(false) : bad(new Error(`unexpected reply "${reply}"`))));
    s.write('zINSTREAM\0');
    createReadStream(file)
      .on('data', (d) => { const n = Buffer.alloc(4); n.writeUInt32BE(d.length); s.write(n); s.write(d); })
      .on('end', () => s.write(Buffer.alloc(4)))
      .on('error', (e) => s.destroy(e));
  });
}

export interface Stored { id: string; name: string; mime: string; kind: Kind; size: number; sha256: string; scan: 'clean' | 'not_scanned' }

/** Streams the request body to private storage, then checks size, type and (if connected) viruses. */
export async function store(req: Request, tenantId: string, kinds: Kind[], maxMb: number): Promise<Stored> {
  const tooBig = () => new Fail(413, `That file is too large. Choose one under ${maxMb} MB.`, 'too_large');
  if (Number(req.headers['content-length'] ?? 0) > maxMb * MB) throw tooBig();
  const id = randomUUID();
  const dest = filePath(tenantId, id), temp = `${dest}.part`;
  await mkdir(path.dirname(dest), { recursive: true });
  const hash = createHash('sha256');
  let size = 0;
  try {
    await pipeline(req, new Transform({
      transform(d, _e, next) { size += d.length; if (size > maxMb * MB) return next(tooBig()); hash.update(d); next(null, d); },
    }), createWriteStream(temp));
    if (!size) throw new Fail(400, 'That file is empty.', 'empty');
    const h = await open(temp), head = Buffer.alloc(Math.min(16, size));
    await h.read(head, 0, head.length, 0);
    await h.close();
    const type = detect(head, kinds);
    // A Word file is a zip; this tells it apart from other zips and refuses macros.
    if (type.kind === 'docx') {
      const all = await readFile(temp);
      if (!all.includes('word/document.xml') || all.includes('vbaProject.bin')) throw new Fail(415, 'That is not a Word file we can accept. Save it as .docx or PDF.', 'bad_type');
    }
    let scan: Stored['scan'] = 'not_scanned';
    if (config.clamav) {
      const clean = await scanClean(temp).catch((e) => { console.error('Virus scanner:', e.message); throw new Fail(503, 'We could not check that file just now. Please try again.', 'scan_down'); });
      if (!clean) throw new Fail(422, 'That file did not pass our virus check.', 'virus');
      scan = 'clean';
    }
    await rename(temp, dest);
    return { id, name: cleanName(String(req.query.name ?? 'file')), mime: type.mime, kind: type.kind, size, sha256: hash.digest('hex'), scan };
  } catch (e) {
    await rm(temp, { force: true });
    throw e;
  }
}

/** Page count and text of a PDF, used for progress and for Lumi. */
export async function readPdf(file: string) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({ data: new Uint8Array(await readFile(file)), useSystemFonts: true, isEvalSupported: false, verbosity: 0 });
  try {
    const doc = await task.promise;
    const pages: string[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const t = await (await doc.getPage(i)).getTextContent();
      pages.push(t.items.map((x) => ('str' in x ? x.str + (x.hasEOL ? '\n' : '') : '')).join('').trim());
    }
    return pages;
  } catch { throw new Fail(422, 'We could not open that PDF. It may be damaged or locked with a password.', 'bad_pdf'); } finally { await task.destroy(); }
}
