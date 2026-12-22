import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, useLogout } from '@als/api-client';
import { ErrorState } from '@primary/components/QueryState';

const inRouter = (ui: ReactNode) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('ErrorState: one friendly screen per error kind', () => {
  it.each([
    ['forbidden', 403, "You can't open this page"],
    ['not_found', 404, "We couldn't find that"],
    ['offline', 0, "You're offline"],
    ['rate_limited', 429, "Let's take a little break"],
    ['subscription_expired', 402, "Your school's ALS plan has ended"],
    ['server', 500, 'Something went wrong'],
  ] as const)('%s', (kind, status, title) => {
    inRouter(<ErrorState error={new ApiError(kind, status, kind, '')} onRetry={() => {}} />);
    expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
  });
  it('offers Try again where retrying can help', () => {
    const retry = vi.fn();
    inRouter(<ErrorState error={new ApiError('server', 503, 'x', '')} onRetry={retry} />);
    screen.getByRole('button', { name: 'Try again' }).click();
    expect(retry).toHaveBeenCalledOnce();
  });
});

describe('logout', () => {
  afterEach(() => vi.unstubAllGlobals());
  it("clears every cached query, so the next child on a shared device sees nothing of this one's data", async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"ok":true}', { status: 200, headers: { 'Content-Type': 'application/json' } })));
    const qc = new QueryClient();
    qc.setQueryData(['progress'], { overallPercent: 65 });
    qc.setQueryData(['lumi', 'conversations'], [{ id: 'conv-1' }]);
    const { result } = renderHook(() => useLogout(), { wrapper: ({ children }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider> });
    await act(async () => {
      result.current.mutate();
    });
    await waitFor(() => expect(qc.getQueryCache().getAll()).toHaveLength(0));
  });
});
