import { useEffect, useRef, useState } from 'react';

type Day = { day: string; done: boolean };

/**
 * Monday to Sunday in one row: green ticks for days with learning, grey circles for the rest.
 * A day that turns done while the page is open (the summary refetches after an activity) gets a short pop.
 */
export function StreakWeek({ week }: { week: Day[] }) {
  const justDone = useNewlyDone(week);
  return (
    <ul className="als-streak-week" aria-label="This week">
      {week.map((d) => (
        <li className="als-streak-day" key={d.day}>
          <span className={`als-streak-dot ${d.done ? 'is-done' : 'is-todo'}${justDone.has(d.day) ? ' is-new' : ''}`} aria-hidden="true">
            {d.done && (
              <svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 13l4 4L19 7" pathLength={1} />
              </svg>
            )}
          </span>
          <span className="als-streak-label">
            {d.day}
            <span className="als-visually-hidden">{d.done ? ': learned' : ': not yet'}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Days that were not done on the previous data and are done now. Cleared once the animation has played. */
function useNewlyDone(week: Day[], ms = 1200) {
  const prev = useRef<Map<string, boolean> | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(() => new Set());
  const key = week.map((d) => `${d.day}:${d.done ? 1 : 0}`).join(',');
  useEffect(() => {
    const before = prev.current;
    prev.current = new Map(week.map((d) => [d.day, d.done]));
    if (!before || before.size === 0) return;
    const added = week.filter((d) => d.done && before.get(d.day) === false).map((d) => d.day);
    if (added.length === 0) return;
    setFresh(new Set(added));
    const t = window.setTimeout(() => setFresh(new Set()), ms);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` captures every change to `week`
  }, [key, ms]);
  return fresh;
}
