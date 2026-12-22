import { describe, expect, it } from 'vitest';
import { dueLabel, formatClock, relativeDay } from '@/modules/student/common/format';

const now = new Date('2026-11-20T10:00:00+05:30');

describe('child-friendly dates', () => {
  it('relativeDay', () => {
    expect(relativeDay('2026-11-20T18:00:00+05:30', now)).toBe('Today');
    expect(relativeDay('2026-11-21T09:00:00+05:30', now)).toBe('Tomorrow');
    expect(relativeDay('2026-11-19T09:00:00+05:30', now)).toBe('Yesterday');
  });
  it('dueLabel', () => {
    expect(dueLabel('2026-11-20T09:00:00+05:30', now)).toEqual({ text: 'Overdue', urgent: true });
    expect(dueLabel('2026-11-20T23:59:00+05:30', now)).toEqual({ text: 'Due Today', urgent: true });
    expect(dueLabel('2026-11-21T23:59:00+05:30', now)).toEqual({ text: 'Due Tomorrow', urgent: true });
    expect(dueLabel('2026-11-25T23:59:00+05:30', now).text).toBe('Due in 5 Days');
  });
  it('formatClock', () => {
    expect(formatClock(65)).toBe('01:05');
    expect(formatClock(-3)).toBe('00:00');
  });
});
