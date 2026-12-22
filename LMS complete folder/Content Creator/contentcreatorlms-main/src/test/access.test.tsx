/**
 * Super Admin permissions in the Content Creator portal (frontend only).
 * Permissions come from GET /me/access (mock API), are held in memory, and shape navigation,
 * routes and actions. The mock API refuses the same requests, as the real backend must.
 */
import { act, screen, waitFor, within } from '@testing-library/react';
import { CREATOR_PERMISSION_KEYS, allPermissions, type CreatorPermissionKey } from '@als/content';
import { describe, expect, it } from 'vitest';
import { useDb } from '@/mocks/db';
import { courseService } from '@/modules/courses/service';
import { mediaService } from '@/modules/media/service';
import { accessService, parseCreatorAccess } from '@/services/access';
import { api, ApiError } from '@/services/http';
import { useAccess } from '@/store/access';
import { renderApp, signInAs } from './utils';

/** Stands in for Super Admin changing the signed-in account's permissions (mock-only endpoint). */
async function grant(overrides: Partial<Record<CreatorPermissionKey, boolean>>, base = true) {
  await api.post('/dev/access', { permissions: { ...allPermissions(CREATOR_PERMISSION_KEYS, base), ...overrides } });
}

async function rejects(p: Promise<unknown>, status: number, msg?: RegExp) {
  const err = await p.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(ApiError);
  expect((err as ApiError).status).toBe(status);
  if (msg) expect((err as ApiError).message).toMatch(msg);
}

const sidebarLinks = async () => {
  const nav = await screen.findByRole('navigation', { name: /main|primary|sidebar/i }).catch(() => null);
  return (nav ? within(nav).queryAllByRole('link') : screen.queryAllByRole('link')).map((a) => a.textContent ?? '');
};

describe('permission service', () => {
  it('returns the shared access shape with the Super Admin keys', async () => {
    await signInAs();
    const raw = await api.get<Record<string, unknown>>('/me/access');
    expect(raw).toMatchObject({ role: 'creator', accountId: 'ALS-CC-001', status: 'active' });
    expect(Object.keys(raw.permissions as object).sort()).toEqual([...CREATOR_PERMISSION_KEYS].sort());
    const loaded = await accessService.me();
    expect(loaded.permissions).toMatchObject({ createCourses: true, publishDirectly: false, editContent: true, saveDrafts: true, submitForApproval: true, viewLibrary: true });
  });

  it('denies anything missing or malformed', () => {
    expect(() => parseCreatorAccess({ role: 'school_admin', accountId: 'x' })).toThrow();
    const p = parseCreatorAccess({ role: 'creator', accountId: 'ALS-CC-001', status: 'weird', permissions: { courses: 'yes', media: true, extra: true } });
    expect(p.status).toBe('suspended');
    expect(p.permissions.createCourses).toBe(false);
    expect(p.permissions.uploadMedia).toBe(true);
    expect(Object.keys(p.permissions)).toHaveLength(9);
  });

  it('never stores permissions in the persisted session', async () => {
    await signInAs();
    renderApp('/dashboard');
    await screen.findByRole('heading', { name: /Priya/ });
    expect(useAccess.getState().status).toBe('ready');
    expect(localStorage.getItem('als-cc-session') ?? '').not.toMatch(/permissions|createCourses/);
  });
});

describe('all permissions on', () => {
  it('shows every navigation item and opens the Media Library and the builder', async () => {
    await signInAs();
    await grant({});
    const { router } = renderApp('/media');
    expect(await screen.findByRole('heading', { name: 'Media Library', level: 1 })).toBeInTheDocument();
    expect(await sidebarLinks()).toEqual(expect.arrayContaining(['Media Library', 'My Courses']));
    await act(() => router.navigate('/courses/CRS-0005/build'));
    expect(await screen.findByRole('heading', { name: 'Addition and Subtraction' })).toBeInTheDocument();
    expect(screen.queryByText(/Save drafts is locked/)).not.toBeInTheDocument();
    // All on includes Publish content, so the action publishes directly.
    expect(screen.getByRole('button', { name: /^Publish$/ })).not.toHaveAttribute('aria-disabled', 'true');
  });
});

describe('all permissions off', () => {
  it('hides the Media Library, denies typed URLs and disables actions', async () => {
    await signInAs();
    await grant({}, false);
    const { router } = renderApp('/media');
    expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
    expect(screen.getByText('View content library')).toBeInTheDocument();
    expect(await sidebarLinks()).not.toContain('Media Library');

    await act(() => router.navigate('/courses/CRS-0005/build'));
    expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
    expect(screen.getByText('Edit content')).toBeInTheDocument();

    await act(() => router.navigate('/dashboard'));
    expect(await screen.findByRole('button', { name: /New course/ })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('button', { name: /Upload media/ })).toHaveAttribute('aria-disabled', 'true');
  });

  it('is refused by the mock API as well', async () => {
    await signInAs();
    await grant({}, false);
    await rejects(courseService.update('CRS-0005', { description: 'x' }), 403, /Edit content is not granted/);
    await rejects(courseService.submit('CRS-0005', ''), 403, /Submit for approval is not granted/);
    await rejects(mediaService.upload([{ name: 'a.png', type: 'image', sizeMb: 1 }]), 403, /Upload videos and resources/);
  });
});

describe('individual permissions', () => {
  it('Save drafts off: the builder is read-only with a banner, and saving is refused', async () => {
    await signInAs();
    await grant({ drafts: false });
    renderApp('/courses/CRS-0005/build');
    expect(await screen.findByText(/Save drafts is locked/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Details/ })).not.toBeInTheDocument();
    await rejects(courseService.update('CRS-0005', { description: 'x' }), 403, /Save drafts is not granted/);
  });

  it('Submit for approval off: submitting is disabled unless Publish content is on', async () => {
    await signInAs();
    await grant({ submit: false, publish: false });
    const { unmount } = renderApp('/courses/CRS-0005/build');
    expect(await screen.findByRole('button', { name: /Submit for review/ })).toHaveAttribute('aria-disabled', 'true');
    unmount();
    useAccess.getState().clear();
    await grant({ submit: false, publish: true });
    renderApp('/courses/CRS-0005/build');
    expect(await screen.findByRole('button', { name: /^Publish$/ })).not.toHaveAttribute('aria-disabled', 'true');
  });

  it('Edit content off: a course row opens the read-only preview instead of the builder', async () => {
    await signInAs();
    await grant({ edit: false });
    const { router } = renderApp('/courses');
    const table = await screen.findByRole('table');
    const row = (await within(table).findByText('Addition and Subtraction')).closest('tr') as HTMLElement;
    await act(async () => row.click());
    await waitFor(() => expect(router.state.location.pathname).toBe('/courses/CRS-0005/preview'));
  });

  it('View content library off: library hidden, pickers disabled, API returns only files in use', async () => {
    await signInAs();
    const all = await mediaService.list();
    await grant({ library: false });
    const limited = await mediaService.list();
    expect(limited.length).toBeLessThan(all.length);
    expect(limited.every((m) => m.usage.length > 0)).toBe(true);
    renderApp('/dashboard');
    await screen.findByRole('heading', { name: /Priya/ });
    expect(await sidebarLinks()).not.toContain('Media Library');
    expect(screen.getByRole('button', { name: /Upload media/ })).toHaveAttribute('aria-disabled', 'true');
  });

  it('a single original permission still works as before (Configure games)', async () => {
    await signInAs();
    await grant({ games: false });
    renderApp('/games');
    expect((await screen.findAllByText(/Configure games is not granted/)).length).toBeGreaterThan(0);
  });
});

describe('changes reaching an open tab', () => {
  it('re-reads permissions when the window regains focus', async () => {
    await signInAs();
    renderApp('/dashboard');
    await screen.findByRole('heading', { name: /Priya/ });
    expect(await sidebarLinks()).toContain('Media Library');
    await grant({ library: false });
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    await waitFor(async () => expect(await sidebarLinks()).not.toContain('Media Library'));
  });

  it('signs out an account that Super Admin suspended', async () => {
    await signInAs();
    useDb.getState().mutate((db) => {
      db.creators.find((c) => c.id === 'ALS-CC-001')!.status = 'Suspended';
    });
    const { router } = renderApp('/dashboard');
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(useAccess.getState().access).toBeNull();
  });
});
