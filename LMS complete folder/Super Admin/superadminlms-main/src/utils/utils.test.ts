import { describe, expect, it } from 'vitest';
import { toCsv } from './csv';
import { addMonths, daysBetween, formatDate } from './dates';
import { classesLabel, classRange } from './format';
import { nextAdminId, nextCreatorId, nextSchoolId } from './ids';
import { emailField, newPasswordField, phoneField } from './validation';

describe('IDs', () => {
  it('continue after the highest number and never reuse a gap', () => {
    expect(nextSchoolId(['ALS-SCH-0001', 'ALS-SCH-0008'])).toBe('ALS-SCH-0009');
    expect(nextAdminId('ALS-SCH-0009', ['ALS-SCH-0001-ADM01'])).toBe('ALS-SCH-0009-ADM01');
    expect(nextAdminId('ALS-SCH-0001', ['ALS-SCH-0001-ADM01'])).toBe('ALS-SCH-0001-ADM02');
    expect(nextCreatorId([])).toBe('ALS-CC-001');
  });
});

describe('CSV', () => {
  const columns = [{ key: 'a', label: 'Name' }];
  it('quotes commas, quotes and line breaks', () => {
    expect(toCsv(columns, [{ a: 'x, "y"' }])).toBe('Name\r\n"x, ""y"""');
  });
  it('stops text from running as a spreadsheet formula, and keeps negative numbers', () => {
    expect(toCsv(columns, [{ a: '=1+1' }, { a: -5 }])).toBe("Name\r\n'=1+1\r\n-5");
  });
});

describe('dates', () => {
  it('clamp to the end of a short month', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2026-12-10', 12)).toBe('2027-12-10');
  });
  it('count days and use three-letter months', () => {
    expect(daysBetween('2026-12-10', '2026-12-31')).toBe(21);
    expect(formatDate('2026-09-14')).toBe('14 Sep 2026');
  });
});

it('writes class lists as ranges', () => {
  expect(classRange([3, 1, 2, 5])).toBe('1–3, 5');
  expect(classesLabel([4])).toBe('Class 4');
});

it('validates email, phone and password', () => {
  expect(emailField().safeParse('a@b').success).toBe(false);
  expect(emailField().safeParse('a@b.demo').success).toBe(true);
  expect(phoneField().safeParse('12345').success).toBe(false);
  expect(phoneField().safeParse('+91 90000 00001').success).toBe(true);
  expect(newPasswordField.safeParse('lowercase1').success).toBe(false);
  expect(newPasswordField.safeParse('Good1234').success).toBe(true);
});
