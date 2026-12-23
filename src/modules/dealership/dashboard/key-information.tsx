'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { AlertCircle, Info, Landmark, Receipt } from 'lucide-react';
import { useCan } from '@/core/auth/can';
import { useFormat } from '@/core/i18n/use-format';
import { compareMoney, sumMoney } from '@/core/lib/money';
import { cn } from '@/core/ui/cn';

function Row({
  icon,
  tone,
  label,
  period,
  value,
  alert,
}: {
  icon: ReactNode;
  tone: 'green' | 'blue' | 'red';
  label: string;
  /** Short period tag shown next to the label, e.g. "(This FY)"; omit when none. */
  period?: string;
  value: string | undefined;
  /** Accessible text for a red warning dot; omit for none. */
  alert?: string;
}) {
  const box = {
    green: 'bg-[var(--dash-green-badge-bg)] text-[var(--dash-green-badge-fg)]',
    blue: 'bg-[var(--dash-blue-badge-bg)] text-[var(--dash-blue-badge-fg)]',
    red: 'bg-[var(--dash-danger-badge-bg)] text-[var(--dash-danger-badge-fg)]',
  }[tone];
  const surface = {
    green: 'bg-[var(--dash-green-box-bg)]',
    blue: 'bg-[var(--dash-blue-box-bg)]',
    red: 'bg-[var(--dash-danger-soft)]',
  }[tone];
  return (
    <li
      data-tone={tone}
      className={cn('dash-box flex min-w-0 items-center gap-2 rounded-lg p-1', surface)}
    >
      <span
        aria-hidden
        className={cn(
          'dash-badge inline-flex size-8 shrink-0 items-center justify-center rounded-lg',
          box,
        )}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <p className="flex min-w-0 items-baseline gap-1 truncate text-xs text-[var(--dash-fg-muted)]">
          <span className="truncate">{label}</span>
          {period && <span className="shrink-0 text-[11px] opacity-80">{period}</span>}
        </p>
        <p
          className={cn(
            'truncate text-base font-bold tabular-nums',
            tone === 'red' ? 'text-[var(--dash-due-fg)]' : 'text-[var(--dash-fg)]',
          )}
        >
          {value ?? '—'}
        </p>
      </div>
      {alert && (
        <span
          role="img"
          aria-label={alert}
          title={alert}
          className="ml-auto size-3 shrink-0 rounded-full bg-[var(--dash-danger)] ring-2 ring-[var(--dash-danger-soft)]"
        />
      )}
    </li>
  );
}

/**
 * The reference's Key Information panel: cost, what customers owe, and the total of their
 * credit limits. A red dot on Total Due warns when the due is above that total. The credit
 * total needs `customer.due.view`; without it the row (and the dot) is absent.
 */
interface CostData {
  totalPurchase?: string;
  expenses: string;
}

export function KeyInformation({
  customerDue,
  customerCreditLimit,
  canSeeCost,
  monthlyCost,
  fiscalCost,
}: {
  customerDue: string | undefined;
  customerCreditLimit: string | undefined;
  /** Cost rows are in the panel from the first paint (as `—`) for anyone who may see them. */
  canSeeCost: boolean;
  monthlyCost: CostData | undefined;
  fiscalCost: CostData | undefined;
}) {
  const t = useTranslations('dealership.dashboard');
  const format = useFormat();
  // The rows follow the person's permissions, not the arrival of the data: a row that popped in
  // later would push the others down. Until its figure is here it shows a dash.
  const canSeeCredit = useCan('customer.due.view');
  // The purchase total the cost rows add up comes only with `profit.view` (the API omits it).
  const canSeeProfit = useCan('profit.view');
  const showCost = canSeeCost && canSeeProfit;
  const dueAboveCredit =
    customerDue !== undefined &&
    customerCreditLimit !== undefined &&
    compareMoney(customerDue, customerCreditLimit) === 1;

  const fiscalTotalCost =
    canSeeCost && fiscalCost?.totalPurchase
      ? sumMoney([fiscalCost.totalPurchase, fiscalCost.expenses])
      : undefined;
  const monthlyTotalCost =
    canSeeCost && monthlyCost?.totalPurchase
      ? sumMoney([monthlyCost.totalPurchase, monthlyCost.expenses])
      : undefined;

  return (
    <section
      aria-labelledby="dash-key-info"
      className="flex min-h-0 min-w-0 flex-col gap-1 overflow-y-auto rounded-card border border-[var(--dash-border)] bg-[var(--dash-surface)] p-1.5 shadow-[var(--dash-shadow)] lg:h-full"
    >
      <h2
        id="dash-key-info"
        className="flex items-center gap-1.5 text-sm font-bold text-[var(--dash-fg)]"
      >
        <Info aria-hidden className="size-4 text-[var(--dash-primary)]" />
        {t('keyInfo.title')}
      </h2>
      <ul className="flex flex-col gap-[var(--dash-gap)]">
        {showCost && (
          <Row
            icon={<Receipt aria-hidden className="size-4" />}
            tone="green"
            label={t('keyInfo.totalCost')}
            period={t('keyInfo.thisFiscalYearShort')}
            value={fiscalTotalCost == null ? undefined : format.moneyRounded(fiscalTotalCost)}
          />
        )}
        {showCost && (
          <Row
            icon={<Receipt aria-hidden className="size-4" />}
            tone="blue"
            label={t('keyInfo.monthlyCost')}
            period={t('keyInfo.thisMonthShort')}
            value={monthlyTotalCost == null ? undefined : format.moneyRounded(monthlyTotalCost)}
          />
        )}
        <Row
          icon={<AlertCircle aria-hidden className="size-4" />}
          tone="red"
          label={t('keyInfo.totalDue')}
          value={customerDue === undefined ? undefined : format.moneyRounded(customerDue)}
          alert={dueAboveCredit ? t('keyInfo.dueAboveCredit') : undefined}
        />
        {canSeeCredit && (
          <Row
            icon={<Landmark aria-hidden className="size-4" />}
            tone="blue"
            label={t('keyInfo.totalCredit')}
            value={
              customerCreditLimit === undefined
                ? undefined
                : format.moneyRounded(customerCreditLimit)
            }
          />
        )}
      </ul>
    </section>
  );
}
