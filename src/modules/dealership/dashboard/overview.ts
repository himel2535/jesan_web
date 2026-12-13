'use client';

import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/core/api/client';
import { dealershipKeys } from '../keys';
import {
  dashboardCashbookQuery,
  dashboardCommissionSeriesQuery,
  dashboardFinanceSummaryQuery,
  dashboardKpisQuery,
  dashboardMonthlySeriesQuery,
  dashboardSettingsQuery,
  type DashboardRange,
} from './api';
import type {
  CashbookResponse,
  CommissionSeriesResponse,
  DashboardSettingsResponse,
  FinanceSummaryResponse,
  KpisResponse,
  MonthlySeriesResponse,
} from './types';

/** `GET dashboard/overview`: each part is the body of the endpoint of the same name. */
export interface DashboardOverviewResponse {
  kpis?: { day: KpisResponse; month: KpisResponse; fiscal: KpisResponse };
  finance?: {
    day: FinanceSummaryResponse;
    month: FinanceSummaryResponse;
    previous: FinanceSummaryResponse;
    fiscal: FinanceSummaryResponse;
  };
  monthlySeries?: { thisFiscalYear: MonthlySeriesResponse; lastFiscalYear: MonthlySeriesResponse };
  settings?: DashboardSettingsResponse;
  /** Only with `commission.view`. */
  commissionSeries?: {
    thisFiscalYear: CommissionSeriesResponse;
    lastFiscalYear: CommissionSeriesResponse;
  };
  /** Only with `cashbook.view`. */
  cashbook?: CashbookResponse;
}

/** The windows the dashboard shows on first paint; the figures are asked for exactly these. */
export interface OverviewWindows {
  day: DashboardRange;
  month: DashboardRange;
  /** What the month is compared with (net-profit growth). */
  previous: DashboardRange;
  fiscal: DashboardRange;
  fiscalYear: number;
}

/**
 * Files every part of the answer under the key its own query uses, so the cards that ask for
 * "kpis of this month" find them already there. Parts the person may not see are simply absent
 * and their cards ask (and are refused) as they always did.
 */
function fileParts(
  queryClient: QueryClient,
  slug: string,
  businessId: string,
  windows: OverviewWindows,
  data: DashboardOverviewResponse,
): void {
  const put = (query: { queryKey: readonly unknown[] }, value: unknown) =>
    queryClient.setQueryData(query.queryKey, value);
  if (data.kpis) {
    put(dashboardKpisQuery(slug, businessId, windows.day), data.kpis.day);
    put(dashboardKpisQuery(slug, businessId, windows.month), data.kpis.month);
    put(dashboardKpisQuery(slug, businessId, windows.fiscal), data.kpis.fiscal);
  }
  if (data.finance) {
    put(dashboardFinanceSummaryQuery(slug, businessId, windows.day), data.finance.day);
    put(dashboardFinanceSummaryQuery(slug, businessId, windows.month), data.finance.month);
    put(dashboardFinanceSummaryQuery(slug, businessId, windows.previous), data.finance.previous);
    put(dashboardFinanceSummaryQuery(slug, businessId, windows.fiscal), data.finance.fiscal);
  }
  if (data.monthlySeries) {
    put(
      dashboardMonthlySeriesQuery(slug, businessId, windows.fiscalYear),
      data.monthlySeries.thisFiscalYear,
    );
    put(
      dashboardMonthlySeriesQuery(slug, businessId, windows.fiscalYear - 1),
      data.monthlySeries.lastFiscalYear,
    );
  }
  if (data.settings) put(dashboardSettingsQuery(slug, businessId), data.settings);
  if (data.commissionSeries) {
    put(
      dashboardCommissionSeriesQuery(slug, businessId, windows.fiscalYear),
      data.commissionSeries.thisFiscalYear,
    );
    put(
      dashboardCommissionSeriesQuery(slug, businessId, windows.fiscalYear - 1),
      data.commissionSeries.lastFiscalYear,
    );
  }
  if (data.cashbook) put(dashboardCashbookQuery(slug, businessId, windows.month), data.cashbook);
}

/**
 * Two requests for the first paint, started together: `core` (cheap: KPIs, charts, cash book,
 * settings) and `finance` (heavy: the four finance summaries). The cheap figures appear as soon as
 * their half answers, without waiting for the heavy one. A failure is not retried and not shown:
 * that half's individual queries are released (see `OverviewGate`) and ask for themselves, which is
 * exactly how the page worked before this endpoint existed.
 */
export function useDashboardOverview(slug: string, businessId: string, windows: OverviewWindows) {
  const queryClient = useQueryClient();
  const query = {
    dayFrom: windows.day.from,
    dayTo: windows.day.to,
    monthFrom: windows.month.from,
    monthTo: windows.month.to,
    prevFrom: windows.previous.from,
    prevTo: windows.previous.to,
    fiscalFrom: windows.fiscal.from,
    fiscalTo: windows.fiscal.to,
    fiscalYear: windows.fiscalYear,
  };
  const half = (part: 'core' | 'finance') => ({
    queryKey: dealershipKeys.list(businessId, 'dashboardOverview', { ...query, part }),
    queryFn: async ({ signal }: { signal: AbortSignal }) => {
      const data = await apiFetch<DashboardOverviewResponse>(
        `/b/${encodeURIComponent(slug)}/dashboard/overview`,
        { query: { ...query, part }, signal },
      );
      fileParts(queryClient, slug, businessId, windows, data);
      return data;
    },
    staleTime: 60_000,
    retry: false,
  });
  return { core: useQuery(half('core')), finance: useQuery(half('finance')) };
}
