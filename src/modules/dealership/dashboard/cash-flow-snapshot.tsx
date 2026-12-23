'use client';

import { useTranslations } from 'next-intl';
import { Landmark, Wallet } from 'lucide-react';
import { ApiError } from '@/core/api/errors';
import { useFormat } from '@/core/i18n/use-format';
import { cn } from '@/core/ui/cn';
import { DeveloperCredit } from '@/core/ui/developer-credit';
import { useDashboardCashbook } from './api';
import { PurchaseTargetCard } from './purchase-target-card';
import type { DayRange } from './periods';

/**
 * The reference's Cash Flow Snapshot: what is actually in hand, and the
 * owner's monthly purchase target with progress. Customer due already has a
 * home in Key Information, so it is not repeated here — the panel keeps to
 * one money figure plus the target, and ends with the developer's credit.
 */
export function CashFlowSnapshot({
  slug,
  businessId,
  today,
  range,
}: {
  slug: string;
  businessId: string;
  today: string;
  range: DayRange;
}) {
  const t = useTranslations('dealership.dashboard');
  const format = useFormat();
  const cashbook = useDashboardCashbook(slug, businessId, range);
  const forbidden = cashbook.error instanceof ApiError && cashbook.error.status === 403;

  const rows = [
    {
      key: 'cash',
      icon: <Wallet aria-hidden className="size-4" />,
      tone: 'bg-[var(--dash-green-box-bg)]',
      badge: 'bg-[var(--dash-green-badge-bg)] text-[var(--dash-green-badge-fg)]',
      label: t('cashFlow.cashInHand'),
      value: forbidden ? undefined : cashbook.data?.availableCashAndBank,
    },
  ];

  return (
    <section
      aria-labelledby="dash-cash-flow"
      className="flex min-h-0 min-w-0 flex-col gap-1 overflow-y-auto rounded-card border border-[var(--dash-border)] bg-[var(--dash-surface)] p-1.5 shadow-[var(--dash-shadow)] lg:h-full"
    >
      <h2
        id="dash-cash-flow"
        className="flex items-center gap-1.5 text-sm font-bold text-[var(--dash-fg)]"
      >
        <Landmark aria-hidden className="size-4 text-[var(--dash-primary)]" />
        {t('cashFlow.title')}
      </h2>
      <ul className="flex flex-col gap-[var(--dash-gap)]">
        {rows
          .filter((row) => row.key !== 'cash' || !forbidden)
          .map((row) => (
            <li
              key={row.key}
              className={cn('dash-box flex min-w-0 items-center gap-2 rounded-lg p-1', row.tone)}
            >
              <span
                aria-hidden
                className={cn(
                  'dash-badge inline-flex size-8 shrink-0 items-center justify-center rounded-lg',
                  row.badge,
                )}
              >
                {row.icon}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs text-[var(--dash-fg-muted)]">{row.label}</p>
                <p className="truncate text-base font-bold text-[var(--dash-fg)] tabular-nums">
                  {row.value === undefined ? '—' : format.moneyRounded(row.value)}
                </p>
              </div>
            </li>
          ))}
      </ul>
      <PurchaseTargetCard slug={slug} businessId={businessId} today={today} />
      <DeveloperCredit className="mt-auto justify-center border-t border-[var(--dash-border)] pt-1.5" />
    </section>
  );
}
