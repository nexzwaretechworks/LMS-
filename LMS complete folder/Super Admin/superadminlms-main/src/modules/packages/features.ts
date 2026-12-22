import type { FeatureKey } from '@/types';

export const FEATURES: { key: FeatureKey; label: string; detail: string }[] = [
  { key: 'games', label: 'Games', detail: 'Practice games from enabled templates' },
  { key: 'xp', label: 'XP and badges', detail: 'Points, levels and badges' },
  { key: 'assessments', label: 'Assessments', detail: 'Quizzes, tests and exam practice' },
  { key: 'competitions', label: 'Competitions', detail: 'Rules are pending approval' },
  { key: 'treasure', label: 'Virtual treasure', detail: 'Unlocks after the learning journey' },
];
