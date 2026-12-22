import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AdminInput, SchoolInput } from '@/types';

export interface SchoolDraft {
  details: SchoolInput;
  academic: { boardId: string; academicYear: string; classes: number[] };
  plan: { packageIds: string[]; seatLimit: number; startsAt: string; endsAt: string };
  admin: AdminInput;
}

interface DraftState {
  draft: Partial<SchoolDraft>;
  step: number;
  save: <K extends keyof SchoolDraft>(key: K, value: SchoolDraft[K]) => void;
  setStep: (step: number) => void;
  clear: () => void;
}

/** The Add School draft stays on this device until the school is created or the draft is discarded. */
export const useSchoolDraft = create<DraftState>()(
  persist(
    (set) => ({
      draft: {},
      step: 0,
      save: (key, value) => set((s) => ({ draft: { ...s.draft, [key]: value } })),
      setStep: (step) => set({ step }),
      clear: () => set({ draft: {}, step: 0 }),
    }),
    { name: 'als-school-draft', version: 1 },
  ),
);
