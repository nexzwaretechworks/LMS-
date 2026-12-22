import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeAll, expect, it, vi } from 'vitest';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { SettingsProvider } from '@/hooks/useSettings';
import { routes } from './routes';

// React Router asks for abort signals that jsdom and Node's Request disagree on.
beforeAll(() => {
  const NodeRequest = globalThis.Request;
  vi.stubGlobal(
    'Request',
    class extends NodeRequest {
      constructor(input: RequestInfo | URL, init?: RequestInit) {
        super(input, init && { ...init, signal: undefined });
      }
    },
  );
});

function open(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <TooltipProvider>
      <SettingsProvider>
        <RouterProvider router={router} />
      </SettingsProvider>
      <Toaster />
    </TooltipProvider>,
  );
  return { router, user: userEvent.setup() };
}

async function signIn(user: ReturnType<typeof userEvent.setup>, id: string, password: string) {
  await user.type(await screen.findByLabelText('Email ID'), id);
  await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Login' }));
}

it('returns to the requested page after signing in', async () => {
  const { router, user } = open('/schools');
  await signIn(user, 'admin@als.demo', 'any-password');
  expect(await screen.findByText('Bright Future School', {}, { timeout: 10_000 })).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/schools');
});

it('keeps an invalid email on the sign-in page', async () => {
  const { router, user } = open('/login');
  await signIn(user, 'not-an-email', 'any-password');
  expect(await screen.findByText('Enter a valid email ID.')).toBeInTheDocument();
  expect(screen.queryByText(/incorrect/i)).not.toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/login');
});

it('asks before suspending a school and then updates the row', async () => {
  const { user } = open('/schools');
  await signIn(user, 'admin@als.demo', 'any-password');
  await user.click(
    await screen.findByRole('button', { name: 'More actions for Oakridge Academy' }, { timeout: 10_000 }),
  );
  await user.click(await screen.findByRole('menuitem', { name: 'Suspend school' }));
  const dialog = await screen.findByRole('dialog', { name: 'Suspend Oakridge Academy?' });
  await user.click(within(dialog).getByRole('button', { name: 'Suspend school' }));
  const row = await screen.findByRole('row', { name: /Oakridge Academy.*Suspended/ });
  expect(row).toBeInTheDocument();
});
