import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'warm';
type Size = 'sm' | 'md' | 'lg' | 'xl';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
  iconOnly?: boolean;
  children?: ReactNode;
}

const variantStyles: Record<Variant, string> = {
  primary:
    'bg-gradient-to-br from-teal-400 to-brand-600 text-white shadow-lg shadow-brand-600/30 hover:shadow-brand-600/50',
  secondary:
    'bg-ink-700/80 text-slate-200 border border-white/5 hover:bg-ink-600/80 backdrop-blur',
  ghost: 'bg-transparent text-slate-300 hover:bg-white/5',
  danger:
    'bg-red-500/15 text-red-300 border border-red-500/20 hover:bg-red-500/25',
  warm: 'bg-gradient-to-br from-warm-400 to-warm-600 text-white shadow-lg shadow-warm-500/30',
};

const sizeStyles: Record<Size, string> = {
  sm: 'h-10 px-3 text-sm rounded-xl',
  md: 'h-12 px-4 text-base rounded-2xl',
  lg: 'h-14 px-6 text-lg rounded-2xl',
  xl: 'h-16 px-8 text-xl rounded-3xl',
};

const iconOnlyStyles: Record<Size, string> = {
  sm: 'h-10 w-10 rounded-xl',
  md: 'h-12 w-12 rounded-2xl',
  lg: 'h-14 w-14 rounded-2xl',
  xl: 'h-16 w-16 rounded-3xl',
};

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant = 'primary', size = 'md', fullWidth, iconOnly, className = '', children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      className={[
        'inline-flex items-center justify-center gap-2 font-semibold',
        'select-none active:scale-[0.97] disabled:opacity-50 disabled:pointer-events-none',
        'transition-all duration-150',
        variantStyles[variant],
        iconOnly ? iconOnlyStyles[size] : sizeStyles[size],
        fullWidth ? 'w-full' : '',
        className,
      ].join(' ')}
      {...rest}
    >
      {children}
    </button>
  );
});
