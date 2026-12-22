import { useEffect, useRef } from 'react';

/** Scrolls a sideways-scrolling bar so its active item is visible. The page itself never moves. */
export function useShowActive<T extends HTMLElement>(active: string) {
  const bar = useRef<T>(null);
  useEffect(() => {
    const item = bar.current?.querySelector<HTMLElement>('[aria-selected=true], [aria-current=page]');
    if (!bar.current || !item) return;
    const outer = bar.current.getBoundingClientRect();
    const inner = item.getBoundingClientRect();
    bar.current.scrollLeft += inner.left + inner.width / 2 - (outer.left + outer.width / 2);
  }, [active]);
  return bar;
}
