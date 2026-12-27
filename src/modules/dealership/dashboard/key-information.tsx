'use client';

import { useTranslations } from 'next-intl';
import { AlertCircle, Info, Receipt, Wallet } from 'lucide-react';
import { useCan } from '@/core/auth/can';
import { useFormat } from '@/core/i18n/use-format';
import { compareMoney, sumMoney } from '@/core/lib/money';
import { InfoRow } from './info-row';

/**
 * The reference's Key Information panel: cost, what customers owe, and the cash in hand. A red
 * dot on Total Due warns when the due is above the customers' credit limits together (shown in
 * the Credit Total panel; absent without `customer.due.view`, and the dot with it).
 */
interface CostData {
  totalPurchase?: string;
  expenses: string;
}

export function KeyInformation({
  customerDue,
  customerCreditLimit,
  cashInHand,
  canSeeCost,
  monthlyCost,
  fiscalCost,
  loading = false,
}: {
  customerDue: string | undefined;
  customerCreditLimit: string | undefined;
  /** Cash and bank now: `null` when the person may not see it, `undefined` while it loads. */
  cashInHand: string | null | undefined;
  /** Cost rows are in the panel from the first paint (as `—`) for anyone who may see them. */
  canSeeCost: boolean;
  monthlyCost: CostData | undefined;
  fiscalCost: CostData | undefined;
  loading?: boolean;
}) {
  const t = useTranslations('dealership.dashboard');
  const format = useFormat();
  // The rows follow the person's permissions, not the arrival of the data: a row that popped in
  // later would push the others down. Until its figure is here it shows a dash.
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
      <ul className="flex flex-col gap-[var(--dash-gap)] lg:flex-1">
        {showCost && (
          <InfoRow
            icon={<Receipt aria-hidden className="size-3.5" />}
            tone="green"
            label={t('keyInfo.totalCost')}
            period={t('keyInfo.thisFiscalYearShort')}
            value={fiscalTotalCost == null ? undefined : format.moneyRounded(fiscalTotalCost)}
            loading={loading}
          />
        )}
        {showCost && (
          <InfoRow
            icon={<Receipt aria-hidden className="size-3.5" />}
            tone="blue"
            label={t('keyInfo.monthlyCost')}
            period={t('keyInfo.thisMonthShort')}
            value={monthlyTotalCost == null ? undefined : format.moneyRounded(monthlyTotalCost)}
            loading={loading}
          />
        )}
        <InfoRow
          icon={<AlertCircle aria-hidden className="size-3.5" />}
          tone="red"
          label={t('keyInfo.totalDue')}
          value={customerDue === undefined ? undefined : format.moneyRounded(customerDue)}
          loading={loading}
          alert={dueAboveCredit ? t('keyInfo.dueAboveCredit') : undefined}
        />
        {cashInHand !== null && (
          <InfoRow
            icon={<Wallet aria-hidden className="size-3.5" />}
            tone="green"
            label={t('keyInfo.cashInHand')}
            value={cashInHand === undefined ? undefined : format.moneyRounded(cashInHand)}
            loading={loading}
          />
        )}
      </ul>
    </section>
  );
}
