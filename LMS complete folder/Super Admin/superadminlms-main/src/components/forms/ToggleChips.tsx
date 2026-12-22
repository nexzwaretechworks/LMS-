import { cn } from '@/utils/cn';
import { ALL_CLASSES } from '@/utils/format';

const chip = (selected: boolean) =>
  cn(
    'touch h-10 border font-semibold transition-colors duration-hover',
    selected
      ? 'border-primary bg-primary text-white'
      : 'border-control bg-surface text-ink hover:border-primary/60 hover:bg-info-soft',
  );

const toggle = <T,>(list: T[], item: T) =>
  list.includes(item) ? list.filter((x) => x !== item) : [...list, item];

export function ClassChips({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {ALL_CLASSES.map((n) => (
        <button
          key={n}
          type="button"
          aria-pressed={value.includes(n)}
          aria-label={`Class ${n}`}
          className={cn(chip(value.includes(n)), 'w-[52px] rounded-control')}
          onClick={() => onChange(toggle(value, n).sort((a, b) => a - b))}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

export function PillChips({
  options,
  value,
  onChange,
}: {
  options: { value: string; label: string }[];
  value: string[];
  onChange: (v: string[]) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value.includes(o.value)}
          className={cn(chip(value.includes(o.value)), 'rounded-full px-3.5')}
          onClick={() => onChange(toggle(value, o.value))}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** One choice out of a few, shown as pills. */
export function ChoiceChips({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          className={cn(chip(value === o.value), 'rounded-full px-3.5')}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
