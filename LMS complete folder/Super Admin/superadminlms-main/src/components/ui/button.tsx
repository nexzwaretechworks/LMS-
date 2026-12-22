import { cva, type VariantProps } from 'class-variance-authority';
import { LoaderCircle } from 'lucide-react';
import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { toast } from '@/store/ui';
import { cn } from '@/utils/cn';
import { Tooltip } from './tooltip';

export const buttonStyles = cva(
  'touch inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-control border font-sans font-semibold transition-colors duration-hover disabled:cursor-not-allowed disabled:opacity-45 aria-disabled:cursor-not-allowed aria-disabled:opacity-45',
  {
    variants: {
      variant: {
        primary: 'border-primary bg-primary text-white enabled:hover:bg-primary-hover',
        secondary: 'border-control bg-surface text-primary enabled:hover:bg-info-soft',
        destructive: 'border-error bg-error text-white enabled:hover:brightness-90',
        'destructive-outline': 'border-control bg-surface text-error enabled:hover:bg-error-soft',
        ghost: 'border-transparent bg-transparent text-primary enabled:hover:bg-info-soft',
      },
      size: {
        md: 'h-10 px-4 text-sm',
        sm: 'h-8 px-2.5 text-sm',
        icon: 'touch-sq size-9 p-0 text-ink',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

type Variants = VariantProps<typeof buttonStyles>;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, Variants {
  loading?: boolean;
  /** Disables the button but keeps it focusable, and explains why in a tooltip. */
  disabledReason?: string;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant,
      size,
      loading,
      disabledReason,
      disabled,
      className,
      children,
      onClick,
      type = 'button',
      ...props
    },
    ref,
  ) => {
    const button = (
      <button
        ref={ref}
        type={disabledReason ? 'button' : type}
        className={cn(buttonStyles({ variant, size }), className)}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        aria-disabled={disabledReason ? true : undefined}
        // Touch screens have no hover, so a tap shows the reason as a toast.
        onClick={disabledReason ? () => toast(disabledReason, 'info') : onClick}
        {...props}
      >
        {loading && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
        {children}
      </button>
    );
    return disabledReason ? <Tooltip content={disabledReason}>{button}</Tooltip> : button;
  },
);
Button.displayName = 'Button';

export function LinkButton({ variant, size, className, ...props }: LinkProps & Variants) {
  // The shared styles use enabled:hover, which never matches a link.
  const hover = !variant || variant === 'primary' ? 'hover:bg-primary-hover' : 'hover:bg-info-soft';
  return <Link className={cn(buttonStyles({ variant, size }), hover, className)} {...props} />;
}
