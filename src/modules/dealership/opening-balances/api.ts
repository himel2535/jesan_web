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

function useInvalidate(businessId: string) {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({
      queryKey: dealershipKeys.entity(businessId, 'openingBalances'),
    });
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

/** `opening.balance.manage` + mandatory `reason`; only the six amount/quantity fields may change. */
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
