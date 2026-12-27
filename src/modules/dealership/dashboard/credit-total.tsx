'use client';

import { useTranslations } from 'next-intl';
import { Factory, Landmark, Users } from 'lucide-react';
import { useCan } from '@/core/auth/can';
import { useFormat } from '@/core/i18n/use-format';
import { DeveloperCredit } from '@/core/ui/developer-credit';
import { InfoRow } from './info-row';
import { PurchaseTargetCard } from './purchase-target-card';

/**
 * The owner's Credit Total panel (before: Cash Flow Snapshot): the credit limits of all
 * customers together and of all suppliers together, each on its own line and never added up,
 * then the monthly purchase target, and the developer's credit at the end.
 */
export function CreditTotal({
  slug,
  businessId,
  today,
  customerCreditLimit,
  supplierCreditLimit,
  loading = false,
}: {
  slug: string;
  businessId: string;
  today: string;
  customerCreditLimit: string | undefined;
  supplierCreditLimit: string | undefined;
  loading?: boolean;
}) {
  const t = useTranslations('dealership.dashboard.creditTotal');
  const format = useFormat();
  // The rows follow the person's permissions, not the arrival of the data (a dash until then),
  // so nothing below them moves.
  const canSeeCustomers = useCan('customer.due.view');
  const canSeeSuppliers = useCan('supplier.due.view');
  const shown = (value: string | undefined) =>
    value === undefined ? undefined : format.moneyRounded(value);

  return (
    <section
      aria-labelledby="dash-credit-total"
      className="flex min-h-0 min-w-0 flex-col gap-1 overflow-y-auto rounded-card border border-[var(--dash-border)] bg-[var(--dash-surface)] p-1.5 shadow-[var(--dash-shadow)] lg:h-full"
    >
      <h2
        id="dash-credit-total"
        className="flex items-center gap-1.5 text-sm font-bold text-[var(--dash-fg)]"
      >
        <Landmark aria-hidden className="size-4 text-[var(--dash-primary)]" />
        {t('title')}
      </h2>
      {(canSeeCustomers || canSeeSuppliers) && (
        <ul className="flex flex-col gap-[var(--dash-gap)]">
          {canSeeCustomers && (
            <InfoRow
              icon={<Users aria-hidden className="size-3.5" />}
              tone="blue"
              label={t('customer')}
              value={shown(customerCreditLimit)}
              loading={loading}
            />
          )}
          {canSeeSuppliers && (
            <InfoRow
              icon={<Factory aria-hidden className="size-3.5" />}
              tone="green"
              label={t('supplier')}
              value={shown(supplierCreditLimit)}
              loading={loading}
            />
          )}
        </ul>
      )}
      <PurchaseTargetCard slug={slug} businessId={businessId} today={today} />
      <DeveloperCredit className="dash-panel-credit mt-auto justify-center border-t border-[var(--dash-border)] pt-1.5" />
    </section>
  );
}
