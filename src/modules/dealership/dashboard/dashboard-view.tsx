'use client';

import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { useCan } from '@/core/auth/can';
import { businessToday } from '@/core/i18n/format';
import { CashFlowSnapshot } from './cash-flow-snapshot';
import { KeyInformation } from './key-information';
import { KpiSections } from './kpi-sections';
import { FinancialSummary } from './financial-summary';
import { MonthlyDailySummary } from './monthly-daily-summary';
import { useDashboardFinanceSummary } from './api';
import { currentFiscalYearRange } from '../fiscal-period';
import { monthPeriods } from './periods';

/** Stands in for a chart panel while its code (recharts) loads. */
function PanelSkeleton() {
  return (
    <div className="h-full min-h-[220px] animate-pulse rounded-card border border-[var(--dash-border)] bg-[var(--dash-surface)] lg:min-h-0" />
  );
}

// recharts is the heaviest part of this page. It loads after the first paint, so the KPI cards and
// summaries show without waiting for it (proposal §9.6).
const SalesCollectionChart = dynamic(
  () => import('./sales-collection-chart').then((m) => m.SalesCollectionChart),
  { ssr: false, loading: PanelSkeleton },
);
const CommissionPanel = dynamic(() => import('./commission-panel').then((m) => m.CommissionPanel), {
  ssr: false,
  loading: PanelSkeleton,
});

/**
 * The business dashboard, laid out as in the reference: a compact header, the
 * two KPI rows in one panel, then the charts beside Key Information, then the
 * financial panels. On laptop and desktop it fills the viewport (`100dvh` less
 * the topbar and page padding) and each row takes its share through `min-h-0`,
 * so the page itself never scrolls; a panel that runs out of room scrolls
 * inside itself rather than shrinking its text.
 */
export function DashboardView({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.dashboard');
  const today = businessToday();
  const month = monthPeriods(today, 'thisMonth').current;
  const canCommission = useCan('commission.view');
  const canCost = useCan('product.cost.view');

  const fiscalRange = currentFiscalYearRange(today);
  const monthlySummary = useDashboardFinanceSummary(slug, businessId, month);
  const fiscalSummary = useDashboardFinanceSummary(slug, businessId, fiscalRange);

  return (
    <div className="dash-scope flex flex-col gap-[5px] lg:grid lg:max-h-[calc(100dvh-5.5rem)] lg:min-h-0 lg:grid-rows-[auto_minmax(180px,1fr)_minmax(180px,1.05fr)] lg:overflow-y-auto">
      <h1 className="sr-only">{t('title')}</h1>

      <KpiSections slug={slug} businessId={businessId} today={today} />

      <div className="grid min-h-0 gap-[5px] lg:grid-cols-12">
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
            slug={slug}
            businessId={businessId}
            today={today}
            customerDue={monthlySummary.data?.customerDue}
            canSeeCommission={canCommission}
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
          />
        </div>
      </div>

      <div className="grid min-h-0 min-w-0 gap-[5px] lg:grid-cols-12">
        {/*
          The owner asked for a wider Financial Summary and a narrower Monthly / Daily:
          the profit figures and their formula need the room, while the small daily/monthly
          box only has to list three figures. Cash Flow keeps its own column.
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
          <CashFlowSnapshot
            slug={slug}
            businessId={businessId}
            today={today}
            range={month}
            customerDue={monthlySummary.data?.customerDue}
          />
        </div>
      </div>
    </div>
  );
}
