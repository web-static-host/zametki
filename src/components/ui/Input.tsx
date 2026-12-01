import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, className = '', ...rest },
  ref,
) {
  return (
    <label className="block">
      {label && (
        <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted mb-1.5">
          {label}
        </span>
      )}
      <input
        ref={ref}
        className={[
          'w-full h-11 px-4 rounded-2xl',
          'surface-input',
          'text-primary placeholder:text-faint',
          'focus:outline-none focus:border-teal-400/40',
          'transition-colors',
          className,
        ].join(' ')}
        {...rest}
      />
      {hint && <span className="block text-[11px] text-faint mt-1">{hint}</span>}
    </label>
  );
});

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, hint, className = '', ...rest },
  ref,
) {
  return (
    <label className="block">
      {label && (
        <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted mb-1.5">
          {label}
        </span>
      )}
      <textarea
        ref={ref}
        className={[
          'w-full px-4 py-2.5 rounded-2xl min-h-[80px] resize-none',
          'surface-input',
          'text-primary placeholder:text-faint',
          'focus:outline-none focus:border-teal-400/40',
          'transition-colors',
          className,
        ].join(' ')}
        {...rest}
      />
      {hint && <span className="block text-[11px] text-faint mt-1">{hint}</span>}
    </label>
  );
});
