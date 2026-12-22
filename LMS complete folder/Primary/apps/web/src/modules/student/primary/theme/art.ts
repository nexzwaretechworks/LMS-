// Maps API keys (subject themes, badge ids, step kinds) to the Primary theme's art.
// Unknown keys fall back to neutral art, so new subjects or badges from the API never break a screen.
import type { BadgeCategory, StepKind, StepStatus } from '@als/api-client';

const SUBJECT_ART: Record<string, string> = {
  maths: 'subjects/maths.webp',
  english: 'subjects/english.webp',
  evs: 'subjects/evs.webp',
  science: 'subjects/science.webp',
  tamil: 'subjects/tamil.webp',
  art: 'subjects/art-and-craft.webp',
};
export const subjectArt = (theme: string) => SUBJECT_ART[theme] ?? 'icons/explore-subjects-book.webp';

const QUIZ_SUBJECT_ART: Record<string, string> = {
  maths: 'icons/quiz-subject-maths.webp',
  english: 'icons/quiz-subject-english.webp',
  evs: 'icons/quiz-subject-evs.webp',
  science: 'icons/quiz-subject-science.webp',
  tamil: 'icons/quiz-subject-tamil.webp',
  art: 'icons/quiz-subject-art.webp',
};
export const quizSubjectArt = (theme: string) => QUIZ_SUBJECT_ART[theme] ?? subjectArt(theme);

const TILE: Record<string, string> = { maths: 'purple', english: 'orange', evs: 'green', science: 'blue', tamil: 'yellow', art: 'pink' };
export const subjectTile = (theme: string) => `tile-${TILE[theme] ?? 'purple'}`;
/** Class suffix used by the demo's subject cards and progress bars (card-maths, bar-maths …). */
export const subjectClass = (theme: string) => (TILE[theme] ? theme : 'maths');

const BADGE_ART: Record<string, [earned: string, locked: string]> = {
  'quick-learner': ['achievements/icons/badge-quick-learner.webp', 'achievements/icons/badge-quick-learner.webp'],
  'quiz-master': ['achievements/icons/badge-quiz-master.webp', 'achievements/icons/badge-quiz-master.webp'],
  'task-completer': ['achievements/icons/badge-task-completer.webp', 'achievements/icons/badge-task-completer.webp'],
  'class-star': ['achievements/icons/badge-class-star.webp', 'achievements/icons/badge-class-star.webp'],
  'streak-7': ['achievements/icons/badge-streak-locked.webp', 'achievements/icons/badge-streak-locked.webp'],
  'subject-expert': ['achievements/icons/badge-expert-locked.webp', 'achievements/icons/badge-expert-locked.webp'],
  'top-performer': ['achievements/icons/badge-performer-locked.webp', 'achievements/icons/badge-performer-locked.webp'],
  'learning-legend': ['achievements/icons/badge-legend-locked.webp', 'achievements/icons/badge-legend-locked.webp'],
};
const CATEGORY_ART: Record<BadgeCategory, string> = {
  learning: 'achievements/icons/cat-learning.webp',
  quiz: 'achievements/icons/cat-quiz.webp',
  assignment: 'achievements/icons/cat-assignment.webp',
  live: 'achievements/icons/cat-live.webp',
  streak: 'achievements/icons/cat-streak.webp',
  special: 'achievements/icons/cat-special.webp',
};
export const categoryArt = (c: BadgeCategory) => CATEGORY_ART[c];
export function badgeArt(id: string, earned: boolean, category: BadgeCategory = 'special'): string {
  const a = BADGE_ART[id];
  return a ? a[earned ? 0 : 1] : CATEGORY_ART[category];
}
/** Large art for the badge detail page. */
export function badgeHeroArt(id: string, earned: boolean, category: BadgeCategory = 'special'): { src: string; wreath: boolean } {
  if (id === 'quick-learner') return { src: 'achievements/icons/hero-quick-learner.webp', wreath: true };
  const base = badgeArt(id, earned, category);
  return { src: BADGE_ART[id] ? base.replace('.webp', '-lg.webp') : base, wreath: false };
}
/** Sticker art for the "My Achievements" widget. */
const CARD_ART: Record<string, string> = {
  'quick-learner': 'icons/card-quick-learner.webp',
  'quiz-master': 'icons/card-quiz-champ.webp',
  'subject-expert': 'icons/card-maths-star.webp',
};
/** Sticker art for badges that have one; others are drawn as a generic sticker. */
export const badgeCardArt = (id: string): string | null => CARD_ART[id] ?? null;

export const STEP_LABEL: Record<StepKind, string> = {
  theory: 'Theory',
  video: 'Video',
  game: 'Game Practice',
  challenge: 'Class Challenge',
  treasure: 'Treasure Reward',
};

/** Island art for the journey and Today's Learning Plan. `home` uses the home screen's grey "locked" art. */
export function islandArt(kind: StepKind, status: StepStatus, variant: 'home' | 'journey'): { src: string; lockBadge: boolean } {
  if (status === 'completed') return { src: `illustrations/island-${kind}-done.webp`, lockBadge: false };
  if (kind === 'treasure') {
    return variant === 'home' && status === 'locked'
      ? { src: 'illustrations/island-treasure.webp', lockBadge: false }
      : { src: 'illustrations/island-treasure-done.webp', lockBadge: status === 'locked' };
  }
  if (status === 'locked' && variant === 'home' && (kind === 'game' || kind === 'challenge'))
    return { src: `illustrations/island-${kind}.webp`, lockBadge: false };
  return { src: `illustrations/island-${kind}-active.webp`, lockBadge: status === 'locked' };
}
