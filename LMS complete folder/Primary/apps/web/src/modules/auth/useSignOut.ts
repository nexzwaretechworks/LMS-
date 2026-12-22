import { useNavigate } from 'react-router-dom';
import { useLogout } from '@als/api-client';
import { useSession } from '@/app/session';

/** Logs out on the server, clears every cached query (inside useLogout) and returns to the start page. */
export function useSignOut() {
  const logout = useLogout();
  const signedOut = useSession((s) => s.signedOut);
  const navigate = useNavigate();
  return {
    pending: logout.isPending,
    signOut: () =>
      logout.mutate(undefined, {
        onSettled: () => {
          signedOut('logout');
          navigate('/', { replace: true });
        },
      }),
  };
}
