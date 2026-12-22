import { create } from 'zustand';
import type { Preferences } from '@als/api-client';

// Local mirror of GET/PUT /api/me/preferences so sound and motion helpers can read it synchronously.
// Defaults are the safe ones: sound OFF until the child turns it on.
export const DEFAULT_PREFS: Preferences = { sound: false, textSize: 'normal', readAloud: false, reducedMotion: false, leaderboardOptOut: false };

interface PrefsState {
  prefs: Preferences;
  setPrefs: (p: Preferences) => void;
}

export const usePrefsStore = create<PrefsState>((set) => ({
  prefs: DEFAULT_PREFS,
  setPrefs: (prefs) => set({ prefs }),
}));

export function systemPrefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export function motionReduced(): boolean {
  return usePrefsStore.getState().prefs.reducedMotion || systemPrefersReducedMotion();
}
