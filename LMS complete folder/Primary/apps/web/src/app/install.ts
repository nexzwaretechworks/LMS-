import { create } from 'zustand';

// "Add to Home Screen": the browser fires beforeinstallprompt once it considers the app installable
// (manifest + service worker, see vite.config.ts). We keep the event so the Profile page can offer it.

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface InstallState {
  event: BeforeInstallPromptEvent | null;
  installed: boolean;
  install: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
}

const standalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

export const useInstall = create<InstallState>((set, get) => ({
  event: null,
  installed: standalone(),
  install: async () => {
    const e = get().event;
    if (!e) return 'unavailable';
    await e.prompt();
    const { outcome } = await e.userChoice;
    set({ event: null, installed: outcome === 'accepted' });
    return outcome;
  },
}));

export function listenForInstallPrompt(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    useInstall.setState({ event: e as BeforeInstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => useInstall.setState({ event: null, installed: true }));
}
