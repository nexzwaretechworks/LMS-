import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppRoutes } from '@/routes';
import { SessionWatcher } from '@/routes/guards';
import { AARAV, DIYA, loginAs, NO_MATCH_ID } from './helpers';

function Where() {
  const l = useLocation();
  return <div data-testid="where">{l.pathname + l.search}</div>;
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <SessionWatcher>
        <AppRoutes />
        <Where />
      </SessionWatcher>
    </MemoryRouter>,
  );
}

describe('App routing', () => {
  it('redirects to login without a session', async () => {
    renderAt(`/parent/c/${AARAV}`);
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/login'));
  });

  it('signs in with any email and password (frontend-only), then reaches Family overview', async () => {
    const user = userEvent.setup();
    renderAt('/login');
    await user.click(screen.getByRole('button', { name: 'Login' }));
    expect(await screen.findByText('Enter your email ID.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Email ID'), 'anyone@example.com');
    await user.type(screen.getByLabelText('Password'), 'anything');
    await user.click(screen.getByRole('button', { name: 'Login' }));
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(/^\/parent$/));
    expect(
      await screen.findByText(/2 children linked across 2 schools/, {}, { timeout: 3000 }),
    ).toBeInTheDocument();
  });

  it('shows No access for a child who is not linked', async () => {
    await loginAs();
    renderAt(`/parent/c/${NO_MATCH_ID}/results`);
    expect(await screen.findByRole('heading', { name: 'No access' }, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.queryByText('Ishaan Raghavan')).not.toBeInTheDocument();
  });

  it('switching child keeps the same page and updates the data', async () => {
    const user = userEvent.setup();
    await loginAs();
    renderAt(`/parent/c/${AARAV}/results?tab=exams`);
    expect(await screen.findByText('Mathematics unit test 2', {}, { timeout: 3000 })).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: /Switch child/ })[0]!);
    const menu = await screen.findByRole('menu');
    await user.click(within(menu).getByRole('menuitemradio', { name: /Diya Narayanan/ }));
    await waitFor(() =>
      expect(screen.getByTestId('where')).toHaveTextContent(`/parent/c/${DIYA}/results?tab=exams`),
    );
    expect(await screen.findByText('Science chapter test: Heat', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.queryByText('Mathematics unit test 2')).not.toBeInTheDocument();
  });

  it('a new parent with no children sees the link empty state', async () => {
    await loginAs('new.parent@mail.demo');
    renderAt('/parent');
    expect(await screen.findByText('No children linked yet', {}, { timeout: 3000 })).toBeInTheDocument();
  });
});
