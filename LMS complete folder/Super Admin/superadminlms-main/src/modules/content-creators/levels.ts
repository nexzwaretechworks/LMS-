/* School levels for creator allocation. The definition itself is shared by every ALS frontend. */
import { classesOfLevel, levelForClass, SCHOOL_LEVELS, type SchoolLevelId } from '@als/content';

export const LEVEL_OPTIONS = SCHOOL_LEVELS.map((l) => ({ value: l.id, label: l.label }));

export const levelsLabel = (levels: SchoolLevelId[]) =>
  levels.map((id) => SCHOOL_LEVELS.find((l) => l.id === id)?.label ?? id).join(', ') || 'No level';

/** Classes of a level, as plain numbers for the allocation form. */
export const levelClasses = (id: SchoolLevelId): number[] => classesOfLevel(id);

/** 'all' when every class of the level is selected, 'some', or 'none'. */
export function levelCoverage(id: SchoolLevelId, classes: number[]): 'all' | 'some' | 'none' {
  const own = levelClasses(id);
  const picked = own.filter((n) => classes.includes(n)).length;
  return picked === own.length ? 'all' : picked ? 'some' : 'none';
}

/** Levels that contain at least one of the classes, in level order. */
export function levelsOfClasses(classes: number[]): SchoolLevelId[] {
  const found = new Set(classes.map((n) => levelForClass(n)));
  return SCHOOL_LEVELS.map((l) => l.id).filter((id) => found.has(id));
}
