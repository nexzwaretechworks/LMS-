import { z } from 'zod';

export type QType = 'single' | 'multi' | 'truefalse' | 'number' | 'written';
export interface QBody { text: string; options?: string[]; answer?: number | number[]; tolerance?: number; why?: string; guide?: string }

const text = (name: string, max: number) => z.string().trim().min(1, `Write the ${name}.`).max(max);
export const QuestionInput = z.object({
  chapterId: z.uuid('Choose a chapter.'), type: z.enum(['single', 'multi', 'truefalse', 'number', 'written']),
  category: text('category', 60), difficulty: z.enum(['easy', 'medium', 'hard']), marks: z.number().int().min(1, 'Marks must be 1 or more.').max(50, 'Marks can be up to 50.'),
  useIn: z.enum(['practice', 'exam', 'both']),
  body: z.object({
    text: text('question', 4000), options: z.array(text('option', 500)).max(8).optional(),
    answer: z.union([z.number(), z.array(z.number().int())]).optional(), tolerance: z.number().min(0).optional(),
    why: z.string().trim().max(2000).default(''), guide: z.string().trim().max(4000).optional(),
  }),
}).superRefine((q, ctx) => {
  const bad = (message: string) => ctx.addIssue({ code: 'custom', message });
  const { options = [], answer } = q.body;
  if (q.type === 'single' || q.type === 'multi' || q.type === 'truefalse') {
    if (options.length < 2) return bad('Add at least two options.');
    if (new Set(options).size !== options.length) return bad('Two options are the same.');
    const inList = (i: unknown) => Number.isInteger(i) && (i as number) >= 0 && (i as number) < options.length;
    if (q.type === 'multi' ? !Array.isArray(answer) || !answer.length || !answer.every(inList) : !inList(answer)) bad('Mark the correct answer.');
  }
  if (q.type === 'number' && !Number.isFinite(answer)) bad('Enter the correct number.');
  if (q.type === 'written' && !q.body.guide) bad('Add a marking guide.');
});

/** What a student may see before answering. */
export const publicQuestion = (q: any) => ({ id: q.id, type: q.type as QType, difficulty: q.difficulty, marks: q.marks, text: q.body.text as string, options: (q.body.options ?? []) as string[] });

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
  return (Array.isArray(b.answer) ? b.answer : [b.answer as number]).map((i) => b.options![i]).join('; ');
}
export function showValue(type: QType, b: QBody, v: unknown): string {
  if (isBlank(v)) return '';
  if (type === 'written' || type === 'number') return String(v);
  return (Array.isArray(v) ? v : [v]).map((i) => b.options?.[i as number] ?? '').join('; ');
}
