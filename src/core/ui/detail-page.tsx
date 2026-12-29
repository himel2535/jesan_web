'use client';

import { ArrowRight, CalendarDays, ChevronDown, ChevronRight, House } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Children, type ReactNode } from 'react';
import { cn } from './cn';
import { Dropdown } from './dropdown';

/**
 * The shared shape of every "details" page: breadcrumb, a hero (icon, name, status, one main
 * action and a "More" menu), a row of key figures, label/value sections and a thin footer with
 * the record's dates. Minimal colour: neutral surfaces, colour only on small icon discs, the
 * status pill and a faint tint on the hero. No business names or rules here.
 *
 * Colours come from the `.dash-scope` tokens (contrast checked in dash-contrast.test.ts), which
 * `DetailPage` puts in scope. Solid surfaces, not glass: these cards often hold tables.
 */

export type DetailHue = 'blue' | 'green' | 'purple' | 'orange';

const DISC: Record<DetailHue, string> = {
  blue: 'bg-[var(--dash-blue-icon-bg)] text-[var(--dash-blue-accent)]',
  green: 'bg-[var(--dash-green-icon-bg)] text-[var(--dash-green-accent)]',
  purple: 'bg-[var(--dash-purple-icon-bg)] text-[var(--dash-purple-accent)]',
  orange: 'bg-[var(--dash-orange-icon-bg)] text-[var(--dash-orange-accent)]',
};

const card =
  'rounded-card border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-fg)] shadow-[var(--dash-shadow)]';

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]';

export function DetailPage({ children }: { children: ReactNode }) {
  return <div className="dash-scope space-y-2">{children}</div>;
}

export interface Crumb {
  label: string;
  href?: string;
}

/** Home › list › this record. The last item is the current page (no link). */
export function Breadcrumbs({ homeHref, items }: { homeHref: string; items: Crumb[] }) {
  const t = useTranslations('detail');
  return (
    <nav aria-label={t('breadcrumb')}>
      <ol className="flex flex-wrap items-center gap-1 text-sm text-[var(--dash-fg-muted)]">
        <li className="flex items-center">
          <Link
            href={homeHref}
            prefetch={false}
            aria-label={t('home')}
            className={cn(
              'inline-flex size-8 items-center justify-center rounded-md hover:text-[var(--dash-fg)]',
              focusRing,
            )}
          >
            <House aria-hidden className="size-4" />
          </Link>
        </li>
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${i}-${item.label}`} className="flex min-w-0 items-center gap-1">
              <ChevronRight aria-hidden className="size-3.5 shrink-0" />
              {item.href && !last ? (
                <Link
                  href={item.href}
                  prefetch={false}
                  className={cn(
                    'truncate rounded px-1 py-1 hover:text-[var(--dash-fg)] hover:underline',
                    focusRing,
                  )}
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={last ? 'page' : undefined}
                  className={cn('truncate px-1', last && 'font-medium text-[var(--dash-fg)]')}
                >
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export type PillTone = 'success' | 'danger' | 'warning' | 'neutral';

const PILL: Record<PillTone, { box: string; dot: string }> = {
  success: {
    box: 'bg-[var(--dash-green-card-bg)] text-[var(--dash-success)]',
    dot: 'bg-[var(--dash-success)]',
  },
  danger: {
    box: 'bg-[var(--dash-danger-soft)] text-[var(--dash-danger)]',
    dot: 'bg-[var(--dash-danger)]',
  },
  warning: {
    box: 'bg-[var(--dash-orange-card-bg)] text-[var(--dash-warning)]',
    dot: 'bg-[var(--dash-warning)]',
  },
  neutral: {
    box: 'bg-[var(--dash-border)] text-[var(--dash-fg-muted)]',
    dot: 'bg-[var(--dash-fg-muted)]',
  },
};

/** A small status label with a dot (the dot is decorative; the text carries the meaning). */
export function StatusPill({ tone, children }: { tone: PillTone; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        PILL[tone].box,
      )}
    >
      <span aria-hidden className={cn('size-1.5 rounded-full', PILL[tone].dot)} />
      {children}
    </span>
  );
}

export interface MoreItem {
  /** Unique within the menu (React key). */
  key: string;
  label: string;
  icon?: ReactNode;
  tone?: 'danger';
  /** A link item… */
  href?: string;
  /** …or a button item. The menu closes first, so a dialog opened here is not inside it. */
  onSelect?: () => void;
}

const menuItem =
  'flex min-h-10 w-full items-center gap-2 rounded-md px-3 text-left text-sm font-medium hover:bg-surface-muted';

/**
 * "More ▾": the page's other actions. Built on `Dropdown`, whose panel unmounts when closed, so
 * items only call back (dialogs live in the page, outside the menu). No items → no button at all.
 */
export function MoreMenu({ items }: { items: MoreItem[] }) {
  const t = useTranslations('detail');
  if (items.length === 0) return null;
  return (
    <Dropdown
      label={t('more')}
      align="end"
      panelClassName="w-60"
      triggerClassName={cn(
        'border border-[var(--dash-border)] bg-[var(--dash-surface)] px-3 text-sm font-medium',
        focusRing,
      )}
      trigger={
        <>
          {t('more')}
          <ChevronDown aria-hidden className="size-4" />
        </>
      }
    >
      {(close) => (
        <ul className="space-y-0.5">
          {items.map((item) => (
            <li key={item.key}>
              {item.href ? (
                <Link
                  href={item.href}
                  prefetch={false}
                  onClick={close}
                  className={cn(menuItem, item.tone === 'danger' && 'text-danger')}
                >
                  {item.icon}
                  {item.label}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    close();
                    item.onSelect?.();
                  }}
                  className={cn(menuItem, item.tone === 'danger' && 'text-danger')}
                >
                  {item.icon}
                  {item.label}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Dropdown>
  );
}

/** Class for a link styled as the hero's main button. */
export const heroButtonClass =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-fg hover:opacity-90';

export function DetailHero({
  icon,
  title,
  subtitle,
  status,
  primaryAction,
  moreItems = [],
  extra,
}: {
  icon: ReactNode;
  title: string;
  subtitle?: ReactNode;
  status?: ReactNode;
  primaryAction?: ReactNode;
  moreItems?: MoreItem[];
  /** Anything else beside the actions (e.g. a badge). */
  extra?: ReactNode;
}) {
  const hasActions = Boolean(primaryAction) || moreItems.length > 0 || Boolean(extra);
  return (
    <section className="flex flex-col gap-2 rounded-card border border-[var(--dash-blue-card-border)] bg-[var(--dash-blue-card-bg)] p-2 sm:flex-row sm:items-center sm:justify-between sm:p-2.5">
      <div className="flex min-w-0 items-center gap-2">
        <span
          aria-hidden
          className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--dash-surface)] text-[var(--dash-blue-accent)] shadow-[var(--dash-shadow)] [&>svg]:size-6"
        >
          {icon}
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-xl leading-tight font-semibold break-words text-[var(--dash-fg)] sm:text-2xl">
              {title}
            </h1>
            {status}
          </div>
          {subtitle ? <p className="mt-1 text-sm text-[var(--dash-fg-muted)]">{subtitle}</p> : null}
        </div>
      </div>
      {hasActions ? (
        <div className="flex flex-wrap items-center gap-2">
          {extra}
          {primaryAction}
          <MoreMenu items={moreItems} />
        </div>
      ) : null}
    </section>
  );
}

/** The row of key figures. Renders nothing when it has no figures. */
export function DetailStats({ children }: { children: ReactNode }) {
  const count = Children.toArray(children).filter(Boolean).length;
  if (count === 0) return null;
  return (
    <div
      className={cn(
        'grid grid-cols-1 gap-1.5 sm:grid-cols-2',
        count >= 3 && 'lg:grid-cols-3',
        count >= 4 && 'xl:grid-cols-4',
      )}
    >
      {children}
    </div>
  );
}

/**
 * One key figure. With `href`, the whole card is a link (an overlay, so nothing interactive is
 * nested) named by `linkLabel`. `emphasis` marks the page's main figure with an accent edge.
 */
export function DetailStat({
  icon,
  hue = 'blue',
  label,
  value,
  note,
  href,
  linkLabel,
  emphasis = false,
}: {
  icon: ReactNode;
  hue?: DetailHue;
  label: string;
  value: ReactNode;
  note?: ReactNode;
  href?: string;
  linkLabel?: string;
  emphasis?: boolean;
}) {
  return (
    <article
      className={cn(
        card,
        'relative flex min-w-0 items-center gap-1.5 p-2 transition-shadow',
        emphasis && 'border-l-4 border-l-[var(--dash-blue-accent)]',
        href && 'hover:border-[var(--dash-blue-card-border)]',
      )}
    >
      {href ? (
        <Link
          href={href}
          prefetch={false}
          aria-label={linkLabel ?? label}
          className={cn('absolute inset-0 rounded-card', focusRing)}
        />
      ) : null}
      <span
        aria-hidden
        className={cn(
          'dash-disc inline-flex size-10 shrink-0 items-center justify-center rounded-xl [&>svg]:size-5',
          DISC[hue],
        )}
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium text-[var(--dash-fg-muted)]">{label}</p>
        <p
          className={cn(
            'mt-0.5 truncate leading-tight text-[var(--dash-fg)] tabular-nums',
            emphasis ? 'text-2xl' : 'text-xl',
          )}
        >
          {value}
        </p>
        {note ? <p className="mt-0.5 text-xs text-[var(--dash-fg-muted)]">{note}</p> : null}
      </div>
      {href ? (
        <ArrowRight aria-hidden className="size-4 shrink-0 text-[var(--dash-fg-muted)]" />
      ) : null}
    </article>
  );
}

export interface DetailField {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
}

/** Side-by-side sections on wide screens (a lone section takes the full width). */
export function DetailSections({ children }: { children: ReactNode }) {
  const count = Children.toArray(children).filter(Boolean).length;
  if (count === 0) return null;
  return (
    <div className={cn('grid items-start gap-2', count > 1 && 'lg:grid-cols-2')}>{children}</div>
  );
}

/**
 * A titled card. `rows` become a label/value list (`<dt>` holds the label text directly, `<dd>`
 * follows it); `children` holds anything else (a table, a note). `wide` spans both columns.
 */
export function DetailSection({
  icon,
  title,
  rows,
  children,
  wide = false,
  action,
}: {
  icon?: ReactNode;
  title: string;
  rows?: DetailField[];
  children?: ReactNode;
  wide?: boolean;
  /** A link or button at the right of the title. */
  action?: ReactNode;
}) {
  return (
    <section className={cn(card, 'min-w-0 p-2 sm:p-2.5', wide && 'lg:col-span-2')}>
      <div className="mb-1 flex items-center justify-between gap-1.5 border-b border-[var(--dash-border)] pb-1.5">
        <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--dash-fg)]">
          <span aria-hidden className="h-4 w-1 rounded-full bg-[var(--dash-blue-accent)]" />
          {icon ? (
            <span aria-hidden className="text-[var(--dash-blue-accent)] [&>svg]:size-4">
              {icon}
            </span>
          ) : null}
          {title}
        </h2>
        {action}
      </div>
      {rows && rows.length > 0 ? <FieldList rows={rows} /> : null}
      {children}
    </section>
  );
}

export function FieldList({ rows }: { rows: DetailField[] }) {
  return (
    <dl className="divide-y divide-[var(--dash-border)]">
      {rows.map((row) => (
        <div
          key={row.label}
          className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-center gap-1.5 py-1.25"
        >
          <dt className="flex items-center gap-2.5 text-sm text-[var(--dash-fg-muted)]">
            {row.icon ? (
              <span aria-hidden className="shrink-0 self-center [&>svg]:size-4">
                {row.icon}
              </span>
            ) : null}
            {row.label}
          </dt>
          <dd className="min-w-0 text-sm font-medium break-words text-[var(--dash-fg)]">
            {row.value ?? '—'}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** The thin footer strip: when the record was created and last changed, and by whom. */
export function DetailMeta({ items }: { items: (string | null | undefined | false)[] }) {
  const shown = items.filter((item): item is string => Boolean(item));
  if (shown.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 rounded-card border border-[var(--dash-border)] bg-[var(--dash-surface)] px-2 py-1.5 text-sm text-[var(--dash-fg-muted)]">
      {shown.map((item) => (
        <p key={item} className="flex items-center gap-2">
          <CalendarDays aria-hidden className="size-4 text-[var(--dash-blue-accent)]" />
          {item}
        </p>
      ))}
    </div>
  );
}

/** The actions a record offers: the "correct" action, the others, and their dialogs. */
export interface RecordActions {
  correctItem: MoreItem | null;
  otherItems: MoreItem[];
  dialogs: ReactNode;
}

export const NO_ACTIONS: RecordActions = { correctItem: null, otherItems: [], dialogs: null };

/** Drops the items the user may not use (null/false). */
export function presentItems(items: (MoreItem | null | undefined | false)[]): MoreItem[] {
  return items.filter((item): item is MoreItem => Boolean(item));
}

/** One menu item shown as the hero's main button instead. */
export function ItemButton({ item }: { item: MoreItem }) {
  if (item.href) {
    return (
      <Link href={item.href} prefetch={false} className={heroButtonClass}>
        {item.icon}
        {item.label}
      </Link>
    );
  }
  return (
    <button type="button" onClick={item.onSelect} className={heroButtonClass}>
      {item.icon}
      {item.label}
    </button>
  );
}

/** "This record is void": who voided it, when and why, right under the hero. */
export function VoidNote({
  title,
  byline,
  reasonLabel,
  reason,
}: {
  title: string;
  byline?: string | null;
  reasonLabel: string;
  reason?: string | null;
}) {
  return (
    <div
      role="note"
      className="space-y-1 rounded-card border border-[var(--dash-danger)] bg-[var(--dash-danger-soft)] px-2 py-1.5 text-sm text-[var(--dash-fg)]"
    >
      <p className="font-semibold text-[var(--dash-danger)]">{title}</p>
      {byline ? <p>{byline}</p> : null}
      {reason ? (
        <p>
          <span className="text-[var(--dash-fg-muted)]">{reasonLabel}: </span>
          {reason}
        </p>
      ) : null}
    </div>
  );
}

/** Classes for a table inside a `DetailSection` (edge to edge, thin dividers, no glass). A
 * tinted, full-contrast header row (contrast-checked in `dash-contrast.test.ts`) so it reads
 * apart from the lines below it. */
export const detailTable = {
  wrap: '-mx-2 -mb-1 relative overflow-x-auto sm:-mx-2.5',
  table: 'w-full text-left text-sm',
  head: 'border-b border-[var(--dash-border)] bg-tint-sky text-fg',
  row: 'border-b border-[var(--dash-border)] last:border-0',
};
