import { Search } from 'lucide-react';
import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { SEARCHABLE_PAGES } from '@/config/navigation';
import { useDebounce } from '@/hooks/useDebounce';
import { useQuery } from '@/hooks/useQuery';
import { searchRecords } from '@/services/search';
import type { SearchResult } from '@/types';
import { cn } from '@/utils/cn';

/** Finds schools, creators, packages and pages. Arrow keys move, Enter opens, Esc closes. */
export function GlobalSearch({ inline, onDone }: { inline?: boolean; onDone?: () => void }) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const q = useDebounce(text.trim());
  const query = useQuery(q ? `search:${q}` : null, () => searchRecords(q));

  const results = useMemo((): SearchResult[] => {
    if (!q) return [];
    const pages = SEARCHABLE_PAGES.filter((p) => p.label.toLowerCase().includes(q.toLowerCase()))
      .slice(0, 5)
      .map((p): SearchResult => ({ id: p.to, group: 'Pages', ...p }));
    return [...(query.data ?? []), ...pages];
  }, [q, query.data]);

  const go = (result: SearchResult) => {
    setText('');
    setOpen(false);
    navigate(result.to);
    onDone?.();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      if (results.length)
        setActive((i) => (i + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length);
    } else if (e.key === 'Enter' && results[active]) {
      e.preventDefault();
      go(results[active]);
    } else if (e.key === 'Escape' && open && !inline) {
      e.preventDefault();
      setOpen(false);
    }
  };

  const showing = (open || Boolean(inline)) && q !== '';
  return (
    <div
      ref={root}
      className={cn('relative', !inline && 'w-[340px] lg:w-[260px] min-[1360px]:w-[340px]')}
      onBlur={(e) => !root.current?.contains(e.relatedTarget) && setOpen(false)}
    >
      <Search
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
        aria-hidden
      />
      <input
        type="text"
        role="combobox"
        aria-label="Search schools, creators, packages and pages"
        aria-expanded={showing}
        aria-controls={`${id}-list`}
        aria-activedescendant={showing && results[active] ? `${id}-${active}` : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        placeholder="Search schools, creators, packages…"
        className="field bg-bg pl-9"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      <div
        className={cn(
          !showing && 'hidden',
          inline
            ? 'mt-2'
            : 'absolute right-0 top-12 z-40 max-h-[420px] w-[380px] overflow-y-auto rounded-control border border-line bg-surface p-1.5 shadow-pop',
        )}
      >
        <ul id={`${id}-list`} role="listbox" aria-label="Search results">
          {results.map((r, i) => (
            <li key={`${r.group}${r.id}`} role="presentation">
              {r.group !== results[i - 1]?.group && (
                <p className="px-2.5 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-muted">
                  {r.group}
                </p>
              )}
              {/* Keyboard use goes through the input, which owns focus. */}
              {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events */}
              <div
                id={`${id}-${i}`}
                role="option"
                tabIndex={-1}
                aria-selected={i === active}
                className={cn(
                  'touch cursor-pointer rounded-lg px-2.5 py-1.5',
                  i === active && 'bg-info-soft',
                )}
                onMouseMove={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => go(r)}
              >
                <span className="block font-semibold">{r.label}</span>
                <span className="block text-xs text-muted">{r.detail}</span>
              </div>
            </li>
          ))}
        </ul>
        {results.length === 0 && (
          <p role="status" className="px-2.5 py-4 text-center text-muted">
            {query.loading ? 'Searching…' : `Nothing found for “${q}”.`}
          </p>
        )}
      </div>
    </div>
  );
}
