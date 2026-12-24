'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/core/api/client';
import { ApiError } from '@/core/api/errors';
import { dealershipKeys } from '../keys';
import type { Page } from '../master-data/types';
import type {
  OpeningBalance,
  OpeningBalanceFilters,
  OpeningBalanceInput,
  OpeningBalancePatch,
} from './types';

const base = (slug: string) => `/b/${encodeURIComponent(slug)}/opening-balances`;

function cleanFilters(filters: OpeningBalanceFilters) {
  return { fiscalYear: filters.fiscalYear, page: filters.page ?? 1 };
}

/** One fiscal year's months, ten per page, newest month first (`opening.balance.view` or `.manage`). */
export function useOpeningBalances(
  slug: string,
  businessId: string,
  filters: OpeningBalanceFilters,
) {
  const query = cleanFilters(filters);
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'openingBalances', query),
    queryFn: ({ signal }) => apiFetch<Page<OpeningBalance>>(base(slug), { query, signal }),
    placeholderData: keepPreviousData,
  });
}

/**
 * These months join the totals of each listed page/report for any date range
 * that reaches back into them (docs/API.md §১৪-খ), so a save here must refresh
 * all of them too, not just this module's own list.
 */
export const OPENING_BALANCE_REFRESH = [
  'openingBalances',
  'fundPosition',
  'fundSettings',
  'accountsSummary',
  'cashBook',
  'dashboardCashbook',
  'dashboardKpis',
  'dashboardMonthly',
  'dashboardCommission',
  'dashboardFinance',
  'reportsSales',
  'salesSummary',
  'reportsCollections',
  'collectionsSummary',
  'reportsDues',
  'reportsExpenses',
  'purchasesSummary',
  'commissionSummary',
  'reportsFiscalYear',
  'reportsPurchases',
  'reportsCommission',
  'reportsCombined',
] as const;

function useInvalidate(businessId: string) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      OPENING_BALANCE_REFRESH.map((entity) =>
        queryClient.invalidateQueries({ queryKey: dealershipKeys.entity(businessId, entity) }),
      ),
    );
}

/** A 404 means the list on screen is stale (the row was removed elsewhere): refresh it too. */
const refreshOn404 = (refresh: () => Promise<unknown>) => (error: unknown) =>
  error instanceof ApiError && error.status === 404 ? refresh() : undefined;

/** `opening.balance.manage`; no Idempotency-Key (not in the API's DTO) — only an inFlight guard. */
export function useCreateOpeningBalance(slug: string, businessId: string) {
  const refresh = useInvalidate(businessId);
  return useMutation({
    mutationFn: (input: OpeningBalanceInput) =>
      apiFetch<OpeningBalance>(base(slug), { method: 'POST', body: input }),
    onSuccess: refresh,
  });
}

/** `opening.balance.manage` + mandatory `reason`; only the eight amount/quantity fields may change. */
export function useUpdateOpeningBalance(slug: string, businessId: string) {
  const refresh = useInvalidate(businessId);
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: OpeningBalancePatch }) =>
      apiFetch<OpeningBalance>(`${base(slug)}/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: patch,
      }),
    onSuccess: refresh,
    onError: refreshOn404(refresh),
  });
}
