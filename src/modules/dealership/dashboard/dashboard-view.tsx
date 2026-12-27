'use client';

import { useTranslations } from 'next-intl';
import { useCan } from '@/core/auth/can';
import { businessToday } from '@/core/i18n/format';
import { CommissionPanel } from './commission-panel';
import { CreditTotal } from './credit-total';
import { KeyInformation } from './key-information';
import { KpiSections } from './kpi-sections';
import { SalesCollectionChart } from './sales-collection-chart';
import { FinancialSummary } from './financial-summary';
import { MonthlyDailySummary } from './monthly-daily-summary';
import { ApiError } from '@/core/api/errors';
import { useDashboardCashbook, useDashboardFinanceSummary } from './api';
import { currentFiscalYearRange, fiscalYearOf } from '../fiscal-period';
import { useDashboardOverview } from './overview';
import { OverviewGate } from './overview-gate';
import { dayPeriods, monthPeriods } from './periods';

/**
 * The business dashboard, laid out as in the reference: a compact header, the
 * two KPI rows in one panel, then the charts beside Key Information, then the
 * financial panels. On laptop and desktop it fills the viewport (`100dvh` less
 * the topbar and page padding) and each row takes its share through `min-h-0`,
 * so the page itself never scrolls; a panel that runs out of room scrolls
 * inside itself rather than shrinking its text. The scrollbar's place is always
 * kept: it used to come with the data and push every card sideways.
 */
export function DashboardView({ slug, businessId }: { slug: string; businessId: string }) {
  const today = businessToday();
  const month = monthPeriods(today, 'thisMonth');
  const overview = useDashboardOverview(slug, businessId, {
    day: dayPeriods(today, 'today').current,
    month: month.current,
    previous: month.previous ?? month.current,
    fiscal: currentFiscalYearRange(today),
    fiscalYear: fiscalYearOf(today),
  });
  // Each card waits for its half of the overview, then finds its figures in place. If a half
  // fails its cards are released and ask one by one, as the page always did.
  return (
    <OverviewGate
      value={{ core: !overview.core.isFetching, finance: !overview.finance.isFetching }}
    >
      <DashboardBody slug={slug} businessId={businessId} />
    </OverviewGate>
  );
}

function DashboardBody({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.dashboard');
  const today = businessToday();
  const month = monthPeriods(today, 'thisMonth').current;
  const canCommission = useCan('commission.view');
  const canCost = useCan('product.cost.view');

  const fiscalRange = currentFiscalYearRange(today);
  const monthlySummary = useDashboardFinanceSummary(slug, businessId, month);
  const fiscalSummary = useDashboardFinanceSummary(slug, businessId, fiscalRange);
  const cashbook = useDashboardCashbook(slug, businessId, month);
  const cashForbidden = cashbook.error instanceof ApiError && cashbook.error.status === 403;

  return (
    <div className="dash-scope flex flex-col gap-[var(--dash-gap)] lg:grid lg:max-h-[calc(100dvh-5.5rem)] lg:min-h-0 lg:[scrollbar-gutter:stable] lg:grid-rows-[auto_minmax(180px,1fr)_minmax(180px,1.05fr)] lg:overflow-y-auto">
      <h1 className="sr-only">{t('title')}</h1>

      <KpiSections slug={slug} businessId={businessId} today={today} />

      <div className="grid min-h-0 gap-[var(--dash-gap)] lg:grid-cols-12">
        <div
          className={`min-h-[220px] min-w-0 lg:min-h-0 ${canCommission ? 'lg:col-span-5' : 'lg:col-span-9'}`}
        >
          <SalesCollectionChart slug={slug} businessId={businessId} today={today} />
        </div>
        {canCommission && (
          <div className="min-h-[220px] min-w-0 lg:col-span-4 lg:min-h-0">
            <CommissionPanel slug={slug} businessId={businessId} today={today} />
          </div>
        )}
        <div className="min-h-[220px] min-w-0 lg:col-span-3 lg:min-h-0">
          <KeyInformation
            customerDue={monthlySummary.data?.customerDue}
            customerCreditLimit={monthlySummary.data?.customerCreditLimit}
            cashInHand={cashForbidden ? null : cashbook.data?.availableCashAndBank}
            canSeeCost={canCost}
            monthlyCost={
              monthlySummary.data
                ? {
                    totalPurchase: monthlySummary.data.totalPurchase,
                    expenses: monthlySummary.data.expenses,
                  }
                : undefined
            }
            fiscalCost={
              fiscalSummary.data
                ? {
                    totalPurchase: fiscalSummary.data.totalPurchase,
                    expenses: fiscalSummary.data.expenses,
                  }
                : undefined
            }
            loading={!monthlySummary.data}
          />
        </div>
      </div>

      <div className="grid min-h-0 min-w-0 gap-[var(--dash-gap)] lg:grid-cols-12">
        {/*
          The owner asked for a wider Financial Summary and a narrower Monthly / Daily:
          the profit figures and their formula need the room, while the small daily/monthly
          box only has to list three figures. Credit Total keeps its own column.
        */}
        <div className="min-w-0 lg:col-span-6">
          <FinancialSummary slug={slug} businessId={businessId} today={today} />
        </div>
        <div className="min-w-0 lg:col-span-3">
          <MonthlyDailySummary
            slug={slug}
            businessId={businessId}
            today={today}
            canSeePurchaseCost={canCost}
          />
        </div>
        <div className="min-w-0 lg:col-span-3">
          <CreditTotal
            slug={slug}
            businessId={businessId}
            today={today}
            customerCreditLimit={monthlySummary.data?.customerCreditLimit}
            supplierCreditLimit={monthlySummary.data?.supplierCreditLimit}
            loading={!monthlySummary.data}
          />
        </div>
      </div>
    </div>
  );
}
