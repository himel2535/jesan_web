'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/core/api/client';
import { LIFETIME_FROM } from '../expenses/shared';
import { dealershipKeys } from '../master-data/api';
import type {
  CollectionsReportFilters,
  CollectionsReportResponse,
  CombinedReportResponse,
  CommissionReportFilters,
  CommissionReportResponse,
  DailySummaryResponse,
  DuesReportFilters,
  DuesReportResponse,
  ExpensesReportFilters,
  ExpensesReportResponse,
  FiscalYearReportResponse,
  InvestmentReportResponse,
  PrintFlag,
  PurchasesReportFilters,
  PurchasesReportResponse,
  SalesReportFilters,
  SalesReportResponse,
  StockMovementsFilters,
  StockMovementsResponse,
  StockReportFilters,
  StockReportResponse,
} from './types';

const base = (slug: string) => `/b/${encodeURIComponent(slug)}`;

/**
 * Only set filters reach the key and the query string (`page` always included). A print
 * (`all: true`) asks for every row on one page, so it is its own cache entry and has no page.
 */
function clean<T extends { page: number } & PrintFlag>(filters: T, keys: readonly (keyof T)[]) {
  const out: Record<string, string | number> = filters.all
    ? { all: 'true', page: 1 }
    : { page: filters.page };
  for (const key of keys) {
    const value = filters[key];
    if (typeof value === 'string' && value) out[String(key)] = value;
  }
  return out;
}

/**
 * "All time" (`from` = `LIFETIME_FROM`) has nothing before it, so the API's "vs last period" would
 * only compare with an empty window: the page and the sheet drop it rather than show "—" changes.
 */
function forWindow<T extends { comparison?: unknown }>(filters: { from?: string | undefined }) {
  if (filters.from !== LIFETIME_FROM) return undefined;
  return (data: T): T => {
    const copy = { ...data };
    delete copy.comparison;
    return copy;
  };
}

const SALES_FILTER_KEYS = ['groupBy', 'from', 'to', 'sort'] as const;

/** Query options for a sales report window; shared by `useSalesReport` and KPI-card `useQueries` groups. */
export function salesReportQuery(slug: string, businessId: string, filters: SalesReportFilters) {
  const query = clean(filters, SALES_FILTER_KEYS);
  return {
    queryKey: dealershipKeys.list(businessId, 'reportsSales', query),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      apiFetch<SalesReportResponse>(`${base(slug)}/reports/sales`, { query, signal }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  };
}

/** Every report is `report.view`, read-only, and never carries a purchase price, profit or commission figure. */
export function useSalesReport(slug: string, businessId: string, filters: SalesReportFilters) {
  return useQuery({
    ...salesReportQuery(slug, businessId, filters),
    select: forWindow<SalesReportResponse>(filters),
  });
}

const COLLECTIONS_FILTER_KEYS = ['groupBy', 'from', 'to'] as const;

/** Query options for a collections report window; shared by `useCollectionsReport` and KPI-card `useQueries` groups. */
export function collectionsReportQuery(
  slug: string,
  businessId: string,
  filters: CollectionsReportFilters,
) {
  const query = clean(filters, COLLECTIONS_FILTER_KEYS);
  return {
    queryKey: dealershipKeys.list(businessId, 'reportsCollections', query),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      apiFetch<CollectionsReportResponse>(`${base(slug)}/reports/collections`, { query, signal }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  };
}

export function useCollectionsReport(
  slug: string,
  businessId: string,
  filters: CollectionsReportFilters,
) {
  return useQuery({
    ...collectionsReportQuery(slug, businessId, filters),
    select: forWindow<CollectionsReportResponse>(filters),
  });
}

export function useDuesReport(slug: string, businessId: string, filters: DuesReportFilters) {
  const query = clean(filters, []);
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'reportsDues', query),
    queryFn: ({ signal }) =>
      apiFetch<DuesReportResponse>(`${base(slug)}/reports/dues`, { query, signal }),
    placeholderData: keepPreviousData,
  });
}

export function useStockReport(slug: string, businessId: string, filters: StockReportFilters) {
  const query = clean(filters, []);
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'reportsStock', query),
    queryFn: ({ signal }) =>
      apiFetch<StockReportResponse>(`${base(slug)}/reports/stock`, { query, signal }),
    placeholderData: keepPreviousData,
  });
}

const STOCK_MOVEMENTS_FILTER_KEYS = ['from', 'to'] as const;

export function useStockMovementsReport(
  slug: string,
  businessId: string,
  filters: StockMovementsFilters,
) {
  const query = clean(filters, STOCK_MOVEMENTS_FILTER_KEYS);
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'reportsStockMovements', query),
    queryFn: ({ signal }) =>
      apiFetch<StockMovementsResponse>(`${base(slug)}/reports/stock-movements`, {
        query,
        signal,
      }),
    placeholderData: keepPreviousData,
  });
}

/** Query options for an expenses report window; shared by `useExpensesReport` and KPI-card `useQueries` groups. No `page`: jesan-api never paginates this one. */
export function expensesReportQuery(
  slug: string,
  businessId: string,
  filters: ExpensesReportFilters,
) {
  const query: Record<string, string | number> = { groupBy: filters.groupBy };
  if (filters.from) query.from = filters.from;
  if (filters.to) query.to = filters.to;
  // Only one line per expense pages; the grouped views come whole.
  if (filters.groupBy === 'transaction') query.page = filters.page ?? 1;
  if (filters.all) {
    query.all = 'true';
    if (filters.groupBy === 'transaction') query.page = 1;
  }
  return {
    queryKey: dealershipKeys.list(businessId, 'reportsExpenses', query),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      apiFetch<ExpensesReportResponse>(`${base(slug)}/reports/expenses`, { query, signal }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  };
}

export function useExpensesReport(
  slug: string,
  businessId: string,
  filters: ExpensesReportFilters,
) {
  return useQuery({
    ...expensesReportQuery(slug, businessId, filters),
    select: forWindow<ExpensesReportResponse>(filters),
  });
}

/** No filter on the dashboard: an empty `date` is a deliberate request for "today", not stale. */
export function useDailySummary(slug: string, businessId: string) {
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'dailySummary', {}),
    queryFn: ({ signal }) =>
      apiFetch<DailySummaryResponse>(`${base(slug)}/reports/daily-summary`, { signal }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

/**
 * The yearly update, July to June (`report.view`): always twelve rows, so no pagination.
 * `enabled` (default true) lets a caller skip the fetch when the viewer lacks `report.view`.
 */
export function useFiscalYearReport(
  slug: string,
  businessId: string,
  fiscalYear: number,
  enabled = true,
) {
  const query = { fiscalYear };
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'reportsFiscalYear', query),
    queryFn: ({ signal }) =>
      apiFetch<FiscalYearReportResponse>(`${base(slug)}/reports/fiscal-year`, { query, signal }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    enabled,
  });
}

const PURCHASES_FILTER_KEYS = ['groupBy', 'from', 'to'] as const;

/**
 * What was bought (`report.view` + `purchase.view`). Amounts are absent without
 * `product.cost.view`: the API drops them, the page only follows.
 */
export function usePurchasesReport(
  slug: string,
  businessId: string,
  filters: PurchasesReportFilters,
) {
  const query = clean(filters, PURCHASES_FILTER_KEYS);
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'reportsPurchases', query),
    queryFn: ({ signal }) =>
      apiFetch<PurchasesReportResponse>(`${base(slug)}/reports/purchases`, { query, signal }),
    select: forWindow<PurchasesReportResponse>(filters),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

const COMMISSION_FILTER_KEYS = ['groupBy', 'from', 'to'] as const;

/** Commission received (owner-only: `report.view` + `commission.view`). */
export function useCommissionReport(
  slug: string,
  businessId: string,
  filters: CommissionReportFilters,
) {
  const query = clean(filters, COMMISSION_FILTER_KEYS);
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'reportsCommission', query),
    queryFn: ({ signal }) =>
      apiFetch<CommissionReportResponse>(`${base(slug)}/reports/commission`, { query, signal }),
    select: forWindow<CommissionReportResponse>(filters),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

/** The combined report's "vs last period" (`previous`, `change`) dropped, for "All time". */
function withoutPrevious(data: CombinedReportResponse): CombinedReportResponse {
  const copy = { ...data };
  delete copy.previous;
  delete copy.change;
  return copy;
}

/**
 * Sales, purchases, collections, expenses and commission of one window (`report.view`; each part
 * behind its own permission, decided by the API). Never paged: the API bounds it by the window.
 */
export function useCombinedReport(
  slug: string,
  businessId: string,
  filters: { from?: string; to?: string },
) {
  const query: Record<string, string> = {};
  if (filters.from) query.from = filters.from;
  if (filters.to) query.to = filters.to;
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'reportsCombined', query),
    queryFn: ({ signal }) =>
      apiFetch<CombinedReportResponse>(`${base(slug)}/reports/combined`, { query, signal }),
    select: filters.from === LIFETIME_FROM ? withoutPrevious : undefined,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

export function useInvestmentReport(
  slug: string,
  businessId: string,
  filters: { from?: string; to?: string },
) {
  const query: Record<string, string> = {};
  if (filters.from) query.from = filters.from;
  if (filters.to) query.to = filters.to;
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'reportsInvestment', query),
    queryFn: ({ signal }) =>
      apiFetch<InvestmentReportResponse>(`${base(slug)}/reports/investment`, { query, signal }),
    placeholderData: keepPreviousData,
  });
}
