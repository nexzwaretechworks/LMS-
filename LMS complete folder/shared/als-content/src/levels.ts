/**
 * School levels and classes: the one agreed definition for every ALS frontend.
 *
 * Level ids are the ones already used by the Primary portal (`Band` in packages/shared-types) and by
 * the ALS main website (STUDENT_LEVELS): 'primary' | 'middle' | 'high' | 'higher-secondary'.
 * Class ids are 'class-1' … 'class-12' (the contract in adminlms/docs/primary-portal-integration.md).
 */

export type SchoolLevelId = 'primary' | 'middle' | 'high' | 'higher-secondary';

/** A class number, 1–12. */
export type ClassNo = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

/** 'class-1' … 'class-12'. */
export type ClassId = `class-${ClassNo}`;

export interface SchoolLevel {
  id: SchoolLevelId;
  label: string;
  /** Inclusive class range. */
  fromClass: ClassNo;
  toClass: ClassNo;
}

export const SCHOOL_LEVELS: readonly SchoolLevel[] = [
  { id: 'primary', label: 'Primary School', fromClass: 1, toClass: 5 },
  { id: 'middle', label: 'Middle School', fromClass: 6, toClass: 8 },
  { id: 'high', label: 'High School', fromClass: 9, toClass: 10 },
  { id: 'higher-secondary', label: 'Higher Secondary', fromClass: 11, toClass: 12 },
];

export const SCHOOL_LEVEL_IDS: readonly SchoolLevelId[] = SCHOOL_LEVELS.map((l) => l.id);

export function isSchoolLevelId(v: unknown): v is SchoolLevelId {
  return typeof v === 'string' && (SCHOOL_LEVEL_IDS as readonly string[]).includes(v);
}

export function isClassNo(v: unknown): v is ClassNo {
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 12;
}

export function getSchoolLevel(id: SchoolLevelId): SchoolLevel {
  const level = SCHOOL_LEVELS.find((l) => l.id === id);
  if (!level) throw new Error(`Unknown school level: ${String(id)}`);
  return level;
}

/** The level a class belongs to, or null for anything outside 1–12. */
export function levelForClass(classNo: number | null | undefined): SchoolLevelId | null {
  if (!isClassNo(classNo)) return null;
  const level = SCHOOL_LEVELS.find((l) => classNo >= l.fromClass && classNo <= l.toClass);
  return level ? level.id : null;
}

export function classesOfLevel(id: SchoolLevelId): ClassNo[] {
  const { fromClass, toClass } = getSchoolLevel(id);
  const out: ClassNo[] = [];
  for (let n = fromClass; n <= toClass; n++) out.push(n as ClassNo);
  return out;
}

export function isClassInLevel(classNo: number, level: SchoolLevelId): boolean {
  return levelForClass(classNo) === level;
}

export function toClassId(classNo: ClassNo): ClassId {
  return `class-${classNo}` as ClassId;
}

/** 'class-7' | 'Class 7' | '7' | 7 -> 7, or null. */
export function parseClassNo(v: string | number | null | undefined): ClassNo | null {
  if (typeof v === 'number') return isClassNo(v) ? v : null;
  const m = /^\s*(?:class[\s-]*)?(\d{1,2})\s*$/i.exec(String(v ?? ''));
  if (!m) return null;
  const n = Number(m[1]);
  return isClassNo(n) ? n : null;
}
