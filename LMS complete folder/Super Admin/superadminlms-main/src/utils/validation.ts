import { z } from 'zod';

export const requiredText = (label: string) => z.string().trim().min(1, `Enter the ${label}.`);

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const emailField = (label = 'email') =>
  z
    .string()
    .trim()
    .min(1, `Enter the ${label}.`)
    .refine((v) => v === '' || EMAIL.test(v), `Enter a valid ${label}.`);

export const phoneField = (label = 'mobile number') =>
  z
    .string()
    .trim()
    .min(1, `Enter the ${label}.`)
    .refine((v) => {
      const digits = v.replace(/\D/g, '').length;
      return v === '' || (/^\+?[\d\s-]+$/.test(v) && digits >= 10 && digits <= 13);
    }, `Enter a valid ${label}, for example +91 90000 00001.`);

/** Number typed in an input. Empty or non-numeric input gives the message instead of NaN. */
export const wholeNumber = (min: number, max: number, message: string) =>
  z.number({ error: message }).int(message).min(min, message).max(max, message);

export const PASSWORD_RULES = [
  { id: 'length', label: '8 or more characters', test: (v: string) => v.length >= 8 },
  { id: 'capital', label: 'A capital letter', test: (v: string) => /[A-Z]/.test(v) },
  { id: 'number', label: 'A number', test: (v: string) => /\d/.test(v) },
];

export const newPasswordField = z
  .string()
  .refine(
    (v) => PASSWORD_RULES.every((r) => r.test(v)),
    'Use 8 or more characters with a capital letter and a number.',
  );
