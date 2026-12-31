'use client';

import { ArrowDown, ArrowUp, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useFormat } from '@/core/i18n/use-format';
import { absoluteMoney, isNegativeMoney, sameMoney } from '@/core/lib/money';
import { cn } from '@/core/ui/cn';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { Figure, PendingFigure } from '../master-data/shared/display';

export const panelClass =
  'dash-scope rounded-card border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-fg)] shadow-[var(--dash-shadow)]';

/** How much a figure moved, as the API computed it: up, down or unchanged. */
export function Change({ value }: { value: string }) {
  const format = useFormat();
  if (sameMoney(value, '0'))
    return <span className="text-[var(--dash-fg-muted)] tabular-nums">— {format.money('0')}</span>;
  const down = isNegativeMoney(value);
  const Icon = down ? ArrowDown : ArrowUp;
  return (
    <span
      className={cn(
        // align-bottom: the arrow must not make its line taller than a line of text.
        'inline-flex items-center gap-1 align-bottom whitespace-nowrap tabular-nums',
        down ? 'text-[var(--dash-danger)]' : 'text-[var(--dash-success)]',
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {down ? '−' : '+'}
      {format.money(absoluteMoney(value))}
    </span>
  );
}

export interface StatementRow {
  key: string;
  label: string;
  /** Missing while the sheet is on its way: the line keeps its place. */
  current?: string;
  previous?: string;
  change?: string;
}

/**
 * One side of the balance sheet: account, amount now, amount then and the change, with a bold
 * total. On a narrow screen the earlier amount is left out; the change still tells it.
 */
export function StatementTable({
  icon: Icon,
  title,
  rows,
  total,
  compare,
  note,
}: {
  icon: LucideIcon;
  title: string;
  rows: StatementRow[];
  total: StatementRow;
  compare: boolean;
  note?: string;
}) {
  const t = useTranslations('dealership.balanceSheet.table');
  const isDesktop = useIsDesktop();
  const cell = 'px-3 py-1.5 text-right';
  // The amounts' columns keep their place when the figures come; a longer amount may still widen one.
  const amount = compare && 'sm:w-[21%]';
  const line = (row: StatementRow, strong: boolean) => (
    <tr
      key={row.key}
      className={cn(
        'border-b border-[var(--dash-border)] last:border-0',
        strong && 'bg-[var(--dash-blue-card-bg)] font-bold',
      )}
    >
      <th scope="row" className={cn('px-3 py-1.5 text-left', strong ? 'font-bold' : 'font-normal')}>
        {row.label}
      </th>
      <td className={cell}>
        <Figure value={row.current} />
      </td>
      {compare ? (
        <>
          <td className={cn(cell, 'hidden sm:table-cell')}>
            <Figure value={row.previous} />
          </td>
          <td className={cell}>
            {row.change !== undefined ? <Change value={row.change} /> : <PendingFigure />}
          </td>
        </>
      ) : null}
    </tr>
  );
  return (
    <section className={cn(panelClass, 'flex flex-col overflow-hidden')} data-print-keep>
      <h2 className="flex items-center gap-2 px-3 pt-1.5 pb-0.5 text-base font-semibold">
        <Icon aria-hidden className="size-4 text-[var(--dash-blue-accent)]" />
        {title}
      </h2>
      {isDesktop ? (
        <div className="relative overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-tint-sky text-xs text-fg">
              <tr className="border-b border-[var(--dash-border)]">
                <th scope="col" className="px-3 py-1.5 text-left font-medium">
                  {t('account')}
                </th>
                <th scope="col" className={cn(cell, 'font-medium', amount)}>
                  {compare ? t('current') : t('amount')}
                </th>
                {compare ? (
                  <>
                    <th
                      scope="col"
                      className={cn(cell, 'hidden font-medium sm:table-cell', amount)}
                    >
                      {t('previous')}
                    </th>
                    <th scope="col" className={cn(cell, 'font-medium', amount)}>
                      {t('change')}
                    </th>
                  </>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => line(row, false))}
              {line(total, true)}
            </tbody>
          </table>
        </div>
      ) : (
        <ul>
          {[...rows.map((row) => [row, false] as const), [total, true] as const].map(
            ([row, strong]) => (
              <li
                key={row.key}
                className={cn(
                  'border-b border-[var(--dash-border)] px-3 py-2 last:border-0',
                  strong && 'bg-[var(--dash-blue-card-bg)] font-bold',
                )}
              >
                <p className="flex items-baseline justify-between gap-3">
                  <span className={cn('min-w-0 text-sm', !strong && 'font-medium')}>
                    {row.label}
                  </span>
                  <span className="shrink-0 text-[15px] font-semibold tabular-nums">
                    <Figure value={row.current} />
                  </span>
                </p>
                {compare ? (
                  <p className="mt-0.5 flex flex-wrap items-baseline justify-between gap-x-3 text-xs font-normal text-[var(--dash-fg-muted)]">
                    <span>
                      {t('previous')}: <Figure value={row.previous} />
                    </span>
                    {row.change !== undefined ? <Change value={row.change} /> : <PendingFigure />}
                  </p>
                ) : null}
              </li>
            ),
          )}
        </ul>
      )}
      {note ? <p className="px-3 py-2 text-xs text-[var(--dash-fg-muted)]">{note}</p> : null}
    </section>
  );
}
