import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | 'link'
  // Legacy aliases mapped cleanly to Light Indigo tokens
  | 'default'
  | 'outline'
  | 'destructive';

export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon' | 'default';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  loadingText?: string;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#3525CD] text-white hover:bg-[#2B1EB0] active:bg-[#221794] border border-transparent shadow-xs',
  default:
    'bg-[#3525CD] text-white hover:bg-[#2B1EB0] active:bg-[#221794] border border-transparent shadow-xs',
  secondary:
    'bg-white text-[#1B1B24] border border-[#E3E0F4] hover:bg-[#F5F2FF] active:bg-[#EAE6F4]',
  outline:
    'bg-white text-[#1B1B24] border border-[#E3E0F4] hover:bg-[#F5F2FF] active:bg-[#EAE6F4]',
  ghost:
    'bg-transparent text-[#464555] border border-transparent hover:bg-[#F5F2FF] hover:text-[#1B1B24] active:bg-[#EAE6F4]',
  danger:
    'bg-[#93000A] text-white border border-transparent hover:bg-[#7A0008] active:bg-[#620006]',
  destructive:
    'bg-[#93000A] text-white border border-transparent hover:bg-[#7A0008] active:bg-[#620006]',
  link:
    'bg-transparent text-[#3525CD] border border-transparent underline-offset-4 hover:underline px-1',
};

// Enforce minimum 44x44px touch target on mobile, compact ergonomic sizing on sm+
const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] sm:min-h-[34px] px-3 py-1.5 text-xs gap-1.5',
  md: 'min-h-[44px] sm:min-h-[40px] px-4 py-2 text-sm gap-2',
  default: 'min-h-[44px] sm:min-h-[40px] px-4 py-2 text-sm gap-2',
  lg: 'min-h-[48px] px-5 py-2.5 text-sm gap-2',
  icon: 'min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] p-2',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      loading = false,
      loadingText,
      disabled,
      type = 'button',
      children,
      ...props
    },
    ref,
  ) => {
    const isDisabled = Boolean(disabled || loading);

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={cn(
          'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-lg font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3525CD] disabled:cursor-not-allowed disabled:opacity-55',
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          className,
        )}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />}
        <span>{loading && loadingText ? loadingText : children}</span>
      </button>
    );
  },
);
Button.displayName = 'Button';
