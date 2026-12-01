import { type ReactNode, type HTMLAttributes } from 'react';

interface Props extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  glow?: boolean;
  accent?: string;
}

export function Card({ children, className = '', glow, accent, style, ...rest }: Props) {
  return (
    <div
      className={[
        'relative rounded-3xl overflow-hidden',
        'bg-ink-800/80 backdrop-blur-xl',
        'border border-white/[0.06]',
        glow ? 'shadow-2xl' : 'shadow-lg shadow-black/20',
        className,
      ].join(' ')}
      style={{
        ...(accent
          ? {
              boxShadow: glow
                ? `0 0 40px -10px ${accent}40, 0 10px 30px -10px rgba(0,0,0,0.5)`
                : undefined,
            }
          : {}),
        ...style,
      }}
      {...rest}
    >
      {children}
    </div>
  );
}
