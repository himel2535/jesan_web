import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from './cn';

/** One fact of a card: a small label over a clear value. Falsy entries are skipped. */
export interface CardFact {
  /** Unique within the card (React key); the label is used when left out. */
  key?: string;
  label: string;
  value: ReactNode;
  /** The figure the card is about (a balance, a total): larger and bold. */
  emphasis?: boolean;
  /** Takes the whole row (a long name or note). */
  wide?: boolean;
}

/** The list of cards that phones get in place of a table. */
export function CardList({ children, className }: { children: ReactNode; className?: string }) {
  return <ul className={cn('space-y-2.5', className)}>{children}</ul>;
}

/**
 * A list record on a phone: the name in bold with the status beside it, a muted line under it,
 * then the figures in a tinted two-column grid (label above, value below) and a footer strip with
 * "Details" and the record's actions. With `href` the whole upper part is one link, so a tap
 * anywhere on it opens the record; the footer's buttons stay separate targets.
 */
export function MobileCard({
  href,
  title,
  meta,
  badge,
  facts = [],
  children,
  footer,
  actions,
  className,
}: {
  href?: string;
  title: ReactNode;
  /** The muted line under the title: code, date, party. */
  meta?: ReactNode;
  /** Top-right: usually a status `Pill`. */
  badge?: ReactNode;
  facts?: (CardFact | null | false | undefined | '' | 0)[];
  /** Extra content under the facts (inside the link when there is one). */
  children?: ReactNode;
  /** Footer, left: a secondary status (delivery progress) or a note. */
  footer?: ReactNode;
  /** Footer, right: `DetailsLink` and the actions menu. */
  actions?: ReactNode;
  className?: string;
}) {
  const shown = facts.filter((fact): fact is CardFact => Boolean(fact));
  // Three short figures fit one row; otherwise two per row.
  const threeAcross = shown.length === 3 && !shown.some((fact) => fact.wide);
  const body = (
    <>
      <span className="flex items-start justify-between gap-2">
        <span className="min-w-0">
          <span className="block text-[15px] leading-snug font-semibold break-words text-fg">
            {title}
          </span>
          {meta ? (
            <span className="mt-0.5 block text-[13px] leading-snug break-words text-fg-muted">
              {meta}
            </span>
          ) : null}
        </span>
        {badge ? <span className="shrink-0 pt-0.5">{badge}</span> : null}
      </span>
      {shown.length ? (
        <span
          className={cn(
            'mt-2.5 grid gap-x-3 gap-y-2 rounded-lg bg-surface-muted px-3 py-2',
            threeAcross ? 'grid-cols-3' : 'grid-cols-2',
          )}
        >
          {shown.map((fact) => (
            <span key={fact.key ?? fact.label} className={cn('min-w-0', fact.wide && 'col-span-2')}>
              <span className="block truncate text-xs text-fg-muted">{fact.label}</span>
              <span
                className={cn(
                  'block font-semibold break-words text-fg tabular-nums',
                  fact.emphasis ? 'text-base font-bold' : 'text-sm',
                )}
              >
                {fact.value}
              </span>
            </span>
          ))}
        </span>
      ) : null}
      {children}
    </>
  );
  return (
    <li
      className={cn(
        'overflow-hidden rounded-card border border-border bg-surface shadow-card',
        className,
      )}
    >
      {href ? (
        <Link
          href={href}
          prefetch={false}
          className="block px-3.5 pt-3 pb-2.5 transition-colors hover:bg-surface-muted/40 active:bg-surface-muted"
        >
          {body}
        </Link>
      ) : (
        <div className="px-3.5 pt-3 pb-2.5">{body}</div>
      )}
      {footer || actions ? (
        <div className="flex min-h-11 items-center justify-between gap-2 border-t border-border py-0.5 pr-1 pl-3.5">
          <div className="min-w-0 text-sm">{footer}</div>
          <div className="flex shrink-0 items-center gap-0.5">{actions}</div>
        </div>
      ) : null}
    </li>
  );
}
