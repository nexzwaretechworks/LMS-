import * as SwitchPrimitive from '@radix-ui/react-switch';
import { Check, ChevronDown } from 'lucide-react';
import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { cn } from '@/utils/cn';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => <input ref={ref} className={cn('field', className)} {...props} />,
);
Input.displayName = 'Input';

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea ref={ref} rows={3} className={cn('field h-auto min-h-20 py-2.5', className)} {...props} />
  ),
);
Textarea.displayName = 'Textarea';

/** Native date input: keyboard friendly and uses the phone's own date picker. */
export const DatePicker = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input ref={ref} type="date" className={cn('field appearance-none', className)} {...props} />
  ),
);
DatePicker.displayName = 'DatePicker';

export interface Option {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  options: Option[];
  /** Adds an empty first option, for example "All boards". */
  placeholder?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, options, placeholder, ...props }, ref) => (
    <span className={cn('relative block', className)}>
      <select ref={ref} className="field cursor-pointer appearance-none truncate pl-3 pr-9" {...props}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2"
        aria-hidden
      />
    </span>
  ),
);
Select.displayName = 'Select';

export const Checkbox = forwardRef<HTMLInputElement, Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>>(
  ({ className, ...props }, ref) => (
    <span className={cn('relative inline-flex size-5 shrink-0', className)}>
      <input
        ref={ref}
        type="checkbox"
        className="peer size-full cursor-pointer appearance-none rounded-[5px] border-[1.5px] border-muted/70 bg-surface transition-colors duration-hover checked:border-primary checked:bg-primary disabled:cursor-not-allowed disabled:opacity-45"
        {...props}
      />
      <Check
        className="pointer-events-none absolute inset-0 m-auto size-3.5 stroke-[3.5] text-white opacity-0 peer-checked:opacity-100"
        aria-hidden
      />
    </span>
  ),
);
Checkbox.displayName = 'Checkbox';

export const Switch = forwardRef<HTMLButtonElement, ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>>(
  ({ className, ...props }, ref) => (
    <SwitchPrimitive.Root
      ref={ref}
      className={cn(
        // The ::after area makes a 44 px target without changing the look.
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full bg-muted/60 p-0.5 transition-colors duration-hover after:absolute after:-inset-y-2.5 after:inset-x-0 after:content-[''] disabled:cursor-not-allowed disabled:opacity-45 data-[state=checked]:bg-primary",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="size-5 rounded-full bg-white shadow transition-transform duration-hover data-[state=checked]:translate-x-5" />
    </SwitchPrimitive.Root>
  ),
);
Switch.displayName = 'Switch';
