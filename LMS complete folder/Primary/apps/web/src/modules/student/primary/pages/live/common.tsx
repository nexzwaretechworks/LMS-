import { useState } from 'react';
import { useSetReminder, type LiveSession } from '@als/api-client';
import { P } from '../../paths';
import { quizSubjectArt } from '../../theme/art';
import { toast } from '../../state/toast';
import { showModal } from '../../state/modal';
import { playSound } from '../../fx/sound';
import { formatTime, relativeDay } from '@/modules/student/common/format';

export const livePath = {
  hub: P.live,
  now: `${P.live}/now`,
  upcoming: `${P.live}/upcoming`,
  history: (tab: 'upcoming' | 'completed' | 'recordings' = 'completed') => `${P.live}/classes?tab=${tab}`,
  session: (id: string) => `${P.live}/${id}`,
  join: (id: string) => `${P.live}/${id}/join`,
  recording: (recordingId: string) => `${P.live}/recordings/${recordingId}`,
};

const BADGE: Record<string, string> = {
  maths: 'icons/live/badge-maths-pi.webp',
  english: 'icons/live/badge-english-book.webp',
  science: 'icons/live/badge-science-flask.webp',
};
export const liveBadge = (theme: string) => BADGE[theme] ?? quizSubjectArt(theme);

/** "Today 11:00 AM" as on the demo's time pill. */
export const whenShort = (s: LiveSession) => `${relativeDay(s.startsAt)} ${formatTime(s.startsAt, true)}`;
export const timeRange = (s: LiveSession) => `${formatTime(s.startsAt, true)} – ${formatTime(s.endsAt, true)}`;

export function ReminderButton({ s }: { s: LiveSession }) {
  const set = useSetReminder();
  const [on, setOn] = useState(s.reminderSet);
  const toggle = () => {
    playSound('pop');
    const next = !on;
    setOn(next);
    set.mutate(
      { id: s.id, on: next },
      {
        onSuccess: (r) => {
          setOn(r.reminderSet);
          toast(r.reminderSet ? `🔔 We'll remind you before ${s.title}` : 'Reminder turned off');
        },
        onError: () => {
          setOn(!next);
          showModal('Reminder', "We couldn't save your reminder. Please try again.");
        },
      },
    );
  };
  return (
    <button type="button" className="btn-live-remind-blue" aria-pressed={on} onClick={toggle} disabled={set.isPending}>
      {on ? '✅ Reminder On' : '🔔 Remind Me'}
    </button>
  );
}
