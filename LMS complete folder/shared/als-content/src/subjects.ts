/**
 * Subjects: one registry so every frontend names a subject the same way.
 *
 * `id`   lowercase slug, the id the LMS portals already use ('maths', 'science', 'physics', …).
 * `code` short uppercase code used inside syllabus chapter ids (SYL-MATH-4-06), as Content Creator does.
 * `name` display name used by Content Creator and Super Admin ('Mathematics', 'Social Science', …).
 * `aliases` other names found in the portals ('Maths', 'Social', 'Business', …).
 *
 * Adding a subject: add one row here. The backend should hold the same list (see README).
 */

export interface SubjectDef {
  id: string;
  code: string;
  name: string;
  aliases: readonly string[];
}

export const SUBJECTS: readonly SubjectDef[] = [
  { id: 'maths', code: 'MATH', name: 'Mathematics', aliases: ['Maths', 'Math'] },
  { id: 'english', code: 'ENG', name: 'English', aliases: [] },
  { id: 'tamil', code: 'TAM', name: 'Tamil', aliases: [] },
  { id: 'evs', code: 'EVS', name: 'Environmental Studies', aliases: ['EVS'] },
  { id: 'science', code: 'SCI', name: 'Science', aliases: [] },
  { id: 'social', code: 'SST', name: 'Social Science', aliases: ['Social', 'Social Studies', 'SST'] },
  { id: 'art', code: 'ART', name: 'Art', aliases: ['Arts and Crafts'] },
  { id: 'computer', code: 'CS', name: 'Computer Science', aliases: ['Computers', 'Computer'] },
  { id: 'hindi', code: 'HIN', name: 'Hindi', aliases: [] },
  { id: 'physics', code: 'PHY', name: 'Physics', aliases: [] },
  { id: 'chemistry', code: 'CHEM', name: 'Chemistry', aliases: [] },
  { id: 'biology', code: 'BIO', name: 'Biology', aliases: [] },
  { id: 'accountancy', code: 'ACC', name: 'Accountancy', aliases: [] },
  { id: 'business', code: 'BST', name: 'Business Studies', aliases: ['Business'] },
  { id: 'economics', code: 'ECO', name: 'Economics', aliases: [] },
  { id: 'history', code: 'HIST', name: 'History', aliases: [] },
  { id: 'polsci', code: 'POL', name: 'Political Science', aliases: ['Pol. Science', 'Civics'] },
  { id: 'geography', code: 'GEO', name: 'Geography', aliases: [] },
];

const norm = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Finds a subject by id, code, name or alias (case and punctuation ignored). */
export function findSubject(idOrName: string | null | undefined): SubjectDef | null {
  if (!idOrName) return null;
  const k = norm(idOrName);
  return SUBJECTS.find((s) => norm(s.id) === k || norm(s.code) === k || norm(s.name) === k || s.aliases.some((a) => norm(a) === k)) ?? null;
}

/** The standard subject id for any known spelling, or null. */
export function subjectIdFor(idOrName: string | null | undefined): string | null {
  return findSubject(idOrName)?.id ?? null;
}
