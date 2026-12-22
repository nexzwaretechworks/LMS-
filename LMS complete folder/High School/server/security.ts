import { createHash, createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { config } from './config';

const COST = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((ok, bad) => scrypt(password.normalize('NFKC'), salt, 32, COST, (e, k) => (e ? bad(e) : ok(k))));

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('base64')}$${(await derive(password, salt)).toString('base64')}`;
}
export async function checkPassword(password: string, stored: string) {
  const [, salt, key] = stored.split('$');
  return timingSafeEqual(await derive(password, Buffer.from(salt, 'base64')), Buffer.from(key, 'base64'));
}
/** Checked when the account does not exist, so both cases take the same time. */
export const DUMMY_HASH = `scrypt$${Buffer.alloc(16).toString('base64')}$${Buffer.alloc(32).toString('base64')}`;

const COMMON = ['password', '12345678', 'qwertyui', 'student123', 'teacher123', 'iloveyou', 'abcdefgh', 'welcome1', 'school123'];
export function passwordProblem(password: string, loginId: string): string | null {
  const p = password.toLowerCase();
  if (password.length < 10) return 'Use at least 10 characters.';
  if (password.length > 200) return 'Use 200 characters or fewer.';
  if (COMMON.some((c) => p.startsWith(c)) || new Set(p).size < 5) return 'That password is too easy to guess. Try three or four random words.';
  if (p.includes(loginId.toLowerCase())) return 'Do not use your ID in your password.';
  return null;
}

export const newToken = () => randomBytes(32).toString('base64url');
export const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');

// No 0/O, 1/I/L, so an ID can be read out or typed from paper.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const group = (n: number) => Array.from({ length: n }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
export const newCertificateId = () => `LU-${group(4)}-${group(4)}-${group(4)}`;
export const temporaryPassword = () => `${group(4)}-${group(4)}-${group(4)}`;
export const signCertificate = (c: { public_id: string; holder: string; title: string; issued_on: string }) =>
  createHmac('sha256', config.certificateSecret).update(JSON.stringify([c.public_id, c.holder, c.title, c.issued_on])).digest('hex');
export const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
