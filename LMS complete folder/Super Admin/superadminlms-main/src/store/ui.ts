import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Crumb {
  label: string;
  to?: string;
}

export type ToastTone = 'success' | 'error' | 'info';
export interface ToastItem {
  id: number;
  tone: ToastTone;
  message: string;
}

interface UiState {
  /** null follows the screen size: open on desktop, icons only on tablets. */
  sidebarCollapsed: boolean | null;
  setSidebarCollapsed: (value: boolean) => void;
  title: string;
  crumbs: Crumb[];
  setPage: (title: string, crumbs: Crumb[]) => void;
  /** Goes up after every save, so open pages reload their data. */
  dataVersion: number;
  invalidate: () => void;
  toasts: ToastItem[];
  dismissToast: (id: number) => void;
}

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      sidebarCollapsed: null,
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      title: '',
      crumbs: [],
      setPage: (title, crumbs) => set({ title, crumbs }),
      dataVersion: 0,
      invalidate: () => set((s) => ({ dataVersion: s.dataVersion + 1 })),
      toasts: [],
      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
    }),
    { name: 'als-ui', partialize: (s) => ({ sidebarCollapsed: s.sidebarCollapsed }) },
  ),
);

let toastId = 0;
export function toast(message: string, tone: ToastTone = 'success') {
  const id = ++toastId;
  useUi.setState((s) => ({
    toasts: [...s.toasts.filter((t) => t.message !== message).slice(-2), { id, tone, message }],
  }));
  setTimeout(() => useUi.getState().dismissToast(id), tone === 'error' ? 8000 : 5000);
}
