import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';
import { server } from '@/mocks/server';
import { useAuth } from '@/store/auth';
import { useDemoDb } from '@/store/demoDb';
import { useSchoolDraft } from '@/store/schoolDraft';

// jsdom has no layout, so these browser features are missing.
vi.stubGlobal('matchMedia', (query: string) => ({
  matches: query.includes('min-width') || query.includes('reduce'),
  addEventListener: () => {},
  removeEventListener: () => {},
}));
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
window.scrollTo = () => {};
Element.prototype.scrollIntoView = () => {};

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  useAuth.getState().signOut();
  useSchoolDraft.getState().clear();
  useDemoDb.getState().reset();
});
afterAll(() => server.close());
