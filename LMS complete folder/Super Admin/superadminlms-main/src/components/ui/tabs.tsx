import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { useShowActive } from '@/hooks/useShowActive';
import { cn } from '@/utils/cn';

export interface TabItem {
  value: string;
  label: string;
  count?: number;
}

/** Tab bar for a panel whose selected tab lives in the URL. Arrow keys move between tabs. */
export function Tabs({
  label,
  items,
  value,
  onChange,
  children,
}: {
  label: string;
  items: TabItem[];
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  const list = useRef<HTMLDivElement>(null);
  const bar = useShowActive<HTMLDivElement>(value);
  const onKeyDown = (e: KeyboardEvent) => {
    const index = items.findIndex((i) => i.value === value);
    const next = {
      ArrowRight: (index + 1) % items.length,
      ArrowLeft: (index - 1 + items.length) % items.length,
      Home: 0,
      End: items.length - 1,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    onChange(items[next].value);
    list.current?.querySelectorAll<HTMLElement>('[role=tab]')[next]?.focus();
  };
  return (
    <div>
      <div ref={bar} className="mb-5 overflow-x-auto overflow-y-hidden border-b border-line">
        <div ref={list} role="tablist" aria-label={label} className="flex w-max gap-5 px-0.5 pt-1">
          {items.map((item) => {
            const selected = item.value === value;
            return (
              <button
                key={item.value}
                type="button"
                role="tab"
                id={`tab-${item.value}`}
                aria-selected={selected}
                aria-controls="tab-panel"
                tabIndex={selected ? 0 : -1}
                onKeyDown={onKeyDown}
                onClick={() => onChange(item.value)}
                className={cn(
                  'touch h-10 whitespace-nowrap border-b-2 px-1 font-semibold transition-colors duration-hover focus-visible:-outline-offset-2',
                  selected ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-ink',
                )}
              >
                {item.label}
                {item.count !== undefined && ` (${item.count})`}
              </button>
            );
          })}
        </div>
      </div>
      <div role="tabpanel" id="tab-panel" aria-labelledby={`tab-${value}`}>
        {children}
      </div>
    </div>
  );
}
