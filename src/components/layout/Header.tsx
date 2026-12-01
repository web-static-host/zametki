import type { ReactNode } from 'react';

interface Props {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}

export function PageHeader({ title, subtitle, action }: Props) {
  return (
    <div className="px-5 pt-2 pb-2 flex items-center justify-between gap-3">
      <div className="min-w-0 flex-1">
        <h1 className="font-display text-2xl font-bold text-primary leading-tight tracking-tight">
          {title}
        </h1>
        {subtitle && <p className="text-xs text-muted mt-0.5">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
