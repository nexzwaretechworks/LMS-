/**
 * ALS main website -> Parent Portal sign-in handoff. Compiled INTO the Parent Portal build by
 * tools/build-parent.mjs; it is not part of the Parent Portal's own source.
 *
 * After the main website's /login validates the Parent demo credentials, it writes a one-time
 * marker to sessionStorage: { role: 'parent', at: <ms> }. It holds no email and no password.
 * Here, after the portal's mock API (MSW) has started and before the app renders, the marker is
 * consumed and the portal's OWN demo sign-in (authService.signInLocally -> /auth/demo-login) is
 * used to open the session, exactly as the portal's login form would.
 */
import { authService } from '@/modules/auth/service';
import { useSession } from '@/store/session';

const KEY = 'als-portal-handoff';
const MAX_AGE_MS = 2 * 60 * 1000;

export async function consumeAlsHandoff(): Promise<void> {
  let raw: string | null = null;
  try {
    raw = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
  } catch {
    return;
  }
  if (!raw) return;
  let marker: { role?: unknown; at?: unknown };
  try {
    marker = JSON.parse(raw);
  } catch {
    return;
  }
  if (marker.role !== 'parent' || typeof marker.at !== 'number' || Date.now() - marker.at > MAX_AGE_MS) return;
  try {
    const s = await authService.signInLocally('', '');
    useSession.getState().signIn(s.token, s.parent);
  } catch {
    // Leave the portal signed out; its own guard then shows its own sign-in screen.
  }
}
