import { create } from 'zustand';
import type { ReactNode } from 'react';

// The demo's single "interactive modal" (title + message + "Awesome!" button), as a store.
// confirmModal() adds a cancel button and resolves with the student's choice.
interface ModalState {
  open: boolean;
  title: string;
  body: ReactNode;
  okLabel: string;
  cancelLabel: string | null;
  resolve: ((ok: boolean) => void) | null;
  show: (title: string, body: ReactNode, opts?: { okLabel?: string; cancelLabel?: string; resolve?: (ok: boolean) => void }) => void;
  close: (ok?: boolean) => void;
}

export const useModal = create<ModalState>((set, get) => ({
  open: false,
  title: '',
  body: '',
  okLabel: 'Awesome! 🚀',
  cancelLabel: null,
  resolve: null,
  show: (title, body, opts) => {
    get().resolve?.(false);
    set({ open: true, title, body, okLabel: opts?.okLabel ?? 'Awesome! 🚀', cancelLabel: opts?.cancelLabel ?? null, resolve: opts?.resolve ?? null });
  },
  close: (ok = false) => {
    const r = get().resolve;
    set({ open: false, resolve: null });
    r?.(ok);
  },
}));

export const showModal = (title: string, body: ReactNode, okLabel?: string) => useModal.getState().show(title, body, { okLabel });

export const confirmModal = (title: string, body: ReactNode, okLabel: string, cancelLabel: string) =>
  new Promise<boolean>((resolve) => useModal.getState().show(title, body, { okLabel, cancelLabel, resolve }));
