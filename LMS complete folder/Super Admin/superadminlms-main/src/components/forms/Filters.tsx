import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Input, Select, type Option } from '@/components/ui/controls';
import { useDebounce } from '@/hooks/useDebounce';
import { cn } from '@/utils/cn';

export function FilterBar({ children }: { children: ReactNode }) {
  return (
    <div role="search" className="card mb-5 grid grid-cols-2 gap-2.5 p-3.5 md:flex">
      {children}
    </div>
  );
}

/** Search box that waits for a pause in typing before it filters. */
export function SearchInput({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  className?: string;
}) {
  const [text, setText] = useState(value);
  const debounced = useDebounce(text);
  const sent = useRef(value);
  const send = useRef(onChange);
  send.current = onChange;

  useEffect(() => {
    if (debounced !== sent.current) {
      sent.current = debounced;
      send.current(debounced);
    }
  }, [debounced]);

  // Follow changes from outside, such as the back button or "Clear filters".
  useEffect(() => {
    if (value !== sent.current) {
      sent.current = value;
      setText(value);
    }
  }, [value]);

  return (
    <Input
      type="search"
      value={text}
      onChange={(e) => setText(e.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
      className={cn('col-span-2 md:flex-[2]', className)}
    />
  );
}

export function FilterSelect({
  label,
  value,
  onChange,
  options,
  all,
  disabled,
  title,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Option[];
  /** Text of the option that turns the filter off. Leave it out when a value is always needed. */
  all?: string;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <Select
      aria-label={label}
      className="min-w-0 md:flex-1"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      options={options}
      placeholder={all}
      disabled={disabled}
      title={title}
    />
  );
}
