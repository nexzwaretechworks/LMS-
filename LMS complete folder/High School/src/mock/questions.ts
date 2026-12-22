import type { QType } from '../data/types';
import type { QBody } from './store';

/** True, false, or null when a teacher must mark it. */
export function correct(type: QType, b: QBody, value: unknown): boolean | null {
  if (type === 'written') return null;
  if (type === 'multi') {
    if (!Array.isArray(value) || !Array.isArray(b.answer)) return false;
    const mine = [...new Set(value)].sort().join(), right = [...new Set(b.answer)].sort().join();
    return mine === right;
  }
  if (type === 'number') {
    const n = typeof value === 'string' && value.trim() ? Number(value.trim().replace(/[−–]/g, '-').replace(/,/g, '')) : value;
    return typeof n === 'number' && Number.isFinite(n) && Math.abs(n - (b.answer as number)) <= (b.tolerance ?? 0) + 1e-9;
  }
  return value === b.answer;
}
export const isBlank = (v: unknown) => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length);
export function showAnswer(type: QType, b: QBody): string {
  if (type === 'written') return '';
  if (type === 'number') return String(b.answer);
  return (Array.isArray(b.answer) ? b.answer : [b.answer as number]).map((i) => b.options?.[i] ?? '').join('; ');
}
export function showValue(type: QType, b: QBody, v: unknown): string {
  if (isBlank(v)) return '';
  if (type === 'written' || type === 'number') return String(v);
  return (Array.isArray(v) ? v : [v]).map((i) => b.options?.[i as number] ?? '').join('; ');
}

// ---- Passwords and codes ----

const COMMON = ['password', '12345678', 'qwertyui', 'student123', 'teacher123', 'iloveyou', 'abcdefgh', 'welcome1', 'school123'];
export function passwordProblem(password: string, loginId: string): string | null {
  const p = password.toLowerCase();
  if (password.length < 10) return 'Use at least 10 characters.';
  if (password.length > 200) return 'Use 200 characters or fewer.';
  if (COMMON.some((c) => p.startsWith(c)) || new Set(p).size < 5) return 'That password is too easy to guess. Try three or four random words.';
  if (p.includes(loginId.toLowerCase())) return 'Do not use your ID in your password.';
  return null;
}
// No 0/O, 1/I/L, so an ID can be read out or typed from paper.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const group = (n: number) => Array.from(crypto.getRandomValues(new Uint32Array(n)), (x) => ALPHABET[x % ALPHABET.length]).join('');
export const newCertificateId = () => `LU-${group(4)}-${group(4)}-${group(4)}`;
export const temporaryPassword = () => `${group(4)}-${group(4)}-${group(4)}`;
export const newToken = () => `${group(8)}${group(8)}${group(8)}${group(8)}`;
