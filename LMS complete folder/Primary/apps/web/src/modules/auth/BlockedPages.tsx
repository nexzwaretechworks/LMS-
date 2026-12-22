import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthShell } from './AuthShell';
import { useSignOut } from './useSignOut';
import { useSession } from '@/app/session';

function SignOutButton() {
  const { signOut, pending } = useSignOut();
  return (
    <button type="button" className="als-auth-btn secondary" onClick={signOut} disabled={pending}>
      Log out
    </button>
  );
}

export function SubscriptionExpiredPage() {
  const me = useSession((s) => s.me);
  return (
    <AuthShell title="Your school's access has paused" lead={`${me?.tenantName ?? 'Your school'}'s learning plan needs renewing.`}>
      <p>Your work is saved. Please tell your teacher or parent — once the school renews, everything will be back.</p>
      <div className="als-auth-row"><SignOutButton /></div>
    </AuthShell>
  );
}

export function NoAccessPage() {
  const me = useSession((s) => s.me);
  return (
    <AuthShell title="This page isn't for you" lead="You don't have access to this page.">
      <p>If you think this is a mistake, please ask your teacher.</p>
      <div className="als-auth-row">
        <Link className="als-auth-btn" to="/">Go to my home</Link>
        {me && <SignOutButton />}
      </div>
    </AuthShell>
  );
}

export function NotFoundPage() {
  return (
    <AuthShell title="Page not found" lead="We couldn't find that page.">
      <div className="als-auth-row"><Link className="als-auth-btn" to="/">Go to my home</Link></div>
    </AuthShell>
  );
}

/** Start-up could not reach the server, so we don't know yet whether there is a session. Not a log-out. */
export function UnreachablePage() {
  const boot = useSession((s) => s.boot);
  const [trying, setTrying] = useState(false);
  return (
    <AuthShell title="You're offline" lead="We can't reach ALS right now.">
      <p>Check your internet connection, then try again. You are still signed in.</p>
      <div className="als-auth-row">
        <button
          type="button"
          className="als-auth-btn"
          disabled={trying}
          onClick={() => {
            setTrying(true);
            void boot().finally(() => setTrying(false));
          }}
        >
          {trying ? 'Trying…' : 'Try again'}
        </button>
      </div>
    </AuthShell>
  );
}
