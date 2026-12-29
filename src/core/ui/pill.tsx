import type { ReactNode } from 'react';
import { cn } from './cn';

export type PillTone = 'success' | 'warning' | 'danger' | 'neutral' | 'info';

/** Text on a soft tint of the same hue; every pair is in the contrast test (tokens.css). */
const TONES: Record<PillTone, { box: string; dot: string }> = {
  success: { box: 'bg-tint-mint text-success', dot: 'bg-success' },
  warning: { box: 'bg-tint-peach text-warning', dot: 'bg-warning' },
  danger: { box: 'bg-tint-rose text-danger', dot: 'bg-danger' },
  neutral: { box: 'bg-surface-muted text-fg-muted', dot: 'bg-fg-muted' },
  info: { box: 'bg-tint-sky text-fg', dot: 'bg-fg-muted' },
};

/**
 * A small status label with a dot, for list cards and rows (works on every page, unlike the
 * dashboard-scoped `StatusPill`). The dot is decorative; the text carries the meaning.
 */
export function Pill({
  tone,
  children,
  className,
}: {
  tone: PillTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        TONES[tone].box,
        className,
      )}
    >
      <span aria-hidden className={cn('size-1.5 shrink-0 rounded-full', TONES[tone].dot)} />
      {children}
    </span>
  );
}
