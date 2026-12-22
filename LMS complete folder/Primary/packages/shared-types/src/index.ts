// Domain types shared by every ALS frontend module (not tied to the API wire format).

export type Role = 'student' | 'teacher' | 'parent' | 'school_admin' | 'super_admin' | 'content_creator';

/** Learning bands. Each band has its own student portal and theme. */
export type Band = 'primary' | 'middle' | 'high' | 'higher-secondary';

export const BAND_LABEL: Record<Band, string> = {
  primary: 'Primary (Classes 1–5)',
  middle: 'Middle (Classes 6–8)',
  high: 'High (Classes 9–10)',
  'higher-secondary': 'Higher Secondary (Classes 11–12)',
};

/** Maps an enrolled grade (1–12) to its band. Returns null for anything outside 1–12. */
export function bandForGrade(grade: number | null | undefined): Band | null {
  if (grade == null || !Number.isInteger(grade)) return null;
  if (grade >= 1 && grade <= 5) return 'primary';
  if (grade >= 6 && grade <= 8) return 'middle';
  if (grade >= 9 && grade <= 10) return 'high';
  if (grade >= 11 && grade <= 12) return 'higher-secondary';
  return null;
}

export function studentHomePath(grade: number | null | undefined): string {
  const band = bandForGrade(grade);
  return band ? `/student/${band}` : '/no-access';
}
