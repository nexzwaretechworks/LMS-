import type { ReactNode } from 'react';
import { useJoinLive, type ApiError } from '@als/api-client';
import { showModal } from '../state/modal';
import { playSound } from '../fx/sound';

function joinErrorText(e: ApiError) {
  // 409: not started yet or already ended. The server's message says which (with the start time).
  if (e.kind === 'conflict') return e.message || "This class isn't open right now.";
  if (e.kind === 'offline') return "You're offline. Check your internet and try again.";
  if (e.kind === 'forbidden') return 'This class is for another class or school.';
  return "We couldn't open the class. Please try again.";
}

/**
 * Asks the join API for a short-lived room link and opens it in a new tab.
 * The room opens with the camera off and without screen-share or open chat for students (set by the provider link).
 */
export function JoinLiveButton({ sessionId, className, children }: { sessionId: string; className: string; children: ReactNode }) {
  const join = useJoinLive();
  const onClick = () => {
    playSound('click');
    // Open the tab synchronously so popup blockers allow it, then point it at the room once the API answers.
    const tab = window.open('about:blank', '_blank');
    join.mutate(sessionId, {
      onSuccess: ({ joinUrl }) => {
        if (tab) {
          tab.opener = null;
          tab.location.href = joinUrl;
        } else window.location.assign(joinUrl);
      },
      onError: (e) => {
        tab?.close();
        showModal('Live class', joinErrorText(e));
      },
    });
  };
  return (
    <button type="button" className={className} onClick={onClick} disabled={join.isPending} aria-busy={join.isPending}>
      {children}
    </button>
  );
}
