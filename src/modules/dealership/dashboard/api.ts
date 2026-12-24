import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch, type ApiGetter } from '@/core/api/client';
import { dealershipKeys } from '../keys';
import { useOverviewReady } from './overview-gate';
import type {
  CashbookResponse,
  CommissionSeriesResponse,
  DashboardSettingsResponse,
  FinanceSummaryResponse,
  KpisResponse,
  MonthlySeriesResponse,
} from './types';

const base = (slug: string) => `/b/${encodeURIComponent(slug)}/dashboard`;

export interface DashboardRange {
  from: string;
  to: string;
}

/** Cash, bank and unassigned positions for a date range (`cashbook.view`). */
export function dashboardCashbookQuery(
  slug: string,
  businessId: string,
  range: DashboardRange,
  get: ApiGetter = apiFetch,
) {
  return {
    queryKey: dealershipKeys.list(businessId, 'dashboardCashbook', { ...range }),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      get<CashbookResponse>(`${base(slug)}/cashbook`, { query: { ...range }, signal }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  };
}

/**
 * Twelve months of collection, sales and quantities for one fiscal year, July to June
 * (`report.view`). `fiscalYear: 2026` is July 2026 - June 2027.
 */
export function dashboardMonthlySeriesQuery(
  slug: string,
  businessId: string,
  fiscalYear: number,
  get: ApiGetter = apiFetch,
) {
  return {
    queryKey: dealershipKeys.list(businessId, 'dashboardMonthly', { fiscalYear }),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      get<MonthlySeriesResponse>(`${base(slug)}/monthly-series`, {
        query: { fiscalYear },
        signal,
      }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  };
}

/**
 * Commission received by month for one fiscal year, July to June, with that year's total
 * (`commission.view`, owner-only).
 */
export function dashboardCommissionSeriesQuery(
  slug: string,
  businessId: string,
  fiscalYear: number,
  get: ApiGetter = apiFetch,
) {
  return {
    queryKey: dealershipKeys.list(businessId, 'dashboardCommission', { fiscalYear }),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      get<CommissionSeriesResponse>(`${base(slug)}/commission-series`, {
        query: { fiscalYear },
        signal,
      }),
    placeholderData: keepPreviousData,
    staleTime: 2 * 60_000,
  };
}

export function useDashboardCashbook(slug: string, businessId: string, range: DashboardRange) {
  return useQuery({
    ...dashboardCashbookQuery(slug, businessId, range),
    enabled: useOverviewReady(),
  });
}

export function useDashboardMonthlySeries(slug: string, businessId: string, fiscalYear: number) {
  return useQuery({
    ...dashboardMonthlySeriesQuery(slug, businessId, fiscalYear),
    enabled: useOverviewReady(),
  });
}

/** Owner-only: pass `enabled = false` for users without `commission.view`, so no request is sent. */
export function useDashboardCommissionSeries(
  slug: string,
  businessId: string,
  fiscalYear: number,
  enabled = true,
) {
  const ready = useOverviewReady();
  return useQuery({
    ...dashboardCommissionSeriesQuery(slug, businessId, fiscalYear),
    enabled: enabled && ready,
  });
}

/** The whole Financial Summary for one window, in a single call (`report.view`). */
export function dashboardFinanceSummaryQuery(
  slug: string,
  businessId: string,
  range: DashboardRange,
  get: ApiGetter = apiFetch,
) {
  return {
    queryKey: dealershipKeys.list(businessId, 'dashboardFinance', { ...range }),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      get<FinanceSummaryResponse>(`${base(slug)}/finance-summary`, {
        query: { ...range },
        signal,
      }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  };
}

export function useDashboardFinanceSummary(
  slug: string,
  businessId: string,
  range: DashboardRange,
) {
  return useQuery({
    ...dashboardFinanceSummaryQuery(slug, businessId, range),
    enabled: useOverviewReady('finance'),
  });
}

/**
 * The four KPI figures (collection, sales, bags sold, bags bought) for one window in one call.
 * Cards that share the window share this query, so a whole row of cards costs one request.
 * There is no comparison window: the cards show the figure for what is selected, nothing else.
 */
export function dashboardKpisQuery(
  slug: string,
  businessId: string,
  range: DashboardRange,
  get: ApiGetter = apiFetch,
) {
  const query = { from: range.from, to: range.to };
  return {
    queryKey: dealershipKeys.list(businessId, 'dashboardKpis', query),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      get<KpisResponse>(`${base(slug)}/kpis`, { query, signal }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  };
}

export function useDashboardKpis(slug: string, businessId: string, range: DashboardRange) {
  return useQuery({ ...dashboardKpisQuery(slug, businessId, range), enabled: useOverviewReady() });
}

/**
 * The owner's dashboard preferences (today: the monthly purchase target).
 * `report.view` is enough to read; a successful PUT needs `dashboard.settings.manage`.
 */
export function dashboardSettingsQuery(
  slug: string,
  businessId: string,
  get: ApiGetter = apiFetch,
) {
  return {
    queryKey: dealershipKeys.list(businessId, 'dashboardSettings', {}),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      get<DashboardSettingsResponse>(`${base(slug)}/settings`, { signal }),
    // The target rarely moves; a longer stale window keeps the Credit Total panel calm.
    staleTime: 5 * 60_000,
  };
}

export function useDashboardSettings(slug: string, businessId: string) {
  return useQuery({ ...dashboardSettingsQuery(slug, businessId), enabled: useOverviewReady() });
}

/**
 * `PUT /dashboard/settings` — owner-only. On success refreshes the settings query
 * so the Credit Total panel picks up the new target without a page reload.
 */
export function useUpdateDashboardSettings(slug: string, businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { monthlyPurchaseTargetBags: number | null }) =>
      apiFetch<DashboardSettingsResponse>(`${base(slug)}/settings`, {
        method: 'PUT',
        body,
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: dealershipKeys.entity(businessId, 'dashboardSettings'),
      }),
  });
}
