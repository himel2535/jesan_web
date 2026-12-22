'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/core/api/client';
import { dealershipKeys } from '../keys';
import { ACCOUNT_MONEY } from './keys';
import type {
  AccountBalances,
  AccountStatement,
  PaymentAccount,
  PaymentAccountInput,
  PaymentAccountList,
  PaymentAccountPatch,
} from './types';

const base = (slug: string) => `/b/${encodeURIComponent(slug)}/payment-accounts`;

export const ACCOUNT_REFRESH = ['paymentAccounts', ...ACCOUNT_MONEY] as const;

export function usePaymentAccounts(slug: string, businessId: string, enabled = true) {
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'paymentAccounts', {}),
    queryFn: ({ signal }) => apiFetch<PaymentAccountList>(base(slug), { signal }),
    staleTime: 60_000,
    enabled,
  });
}

export function useAccountBalances(slug: string, businessId: string, enabled = true) {
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'paymentBalances', {}),
    queryFn: ({ signal }) => apiFetch<AccountBalances>(`${base(slug)}/balances`, { signal }),
    enabled,
  });
}

export function useAccountStatement(
  slug: string,
  businessId: string,
  id: string,
  filters: { from?: string; to?: string; page: number },
) {
  const query: Record<string, string | number> = { page: filters.page };
  if (filters.from) query.from = filters.from;
  if (filters.to) query.to = filters.to;
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'paymentStatement', { id, ...query }),
    queryFn: ({ signal }) =>
      apiFetch<AccountStatement>(`${base(slug)}/${encodeURIComponent(id)}/statement`, {
        query,
        signal,
      }),
    placeholderData: keepPreviousData,
  });
}

function useRefreshAccounts(businessId: string) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      ACCOUNT_REFRESH.map((entity) =>
        queryClient.invalidateQueries({ queryKey: dealershipKeys.entity(businessId, entity) }),
      ),
    );
}

export function useCreateAccount(slug: string, businessId: string) {
  const refresh = useRefreshAccounts(businessId);
  return useMutation({
    mutationFn: ({
      input,
      idempotencyKey,
    }: {
      input: PaymentAccountInput;
      idempotencyKey: string;
    }) =>
      apiFetch<PaymentAccount>(base(slug), {
        method: 'POST',
        body: input,
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
    onSuccess: refresh,
  });
}

export function useUpdateAccount(slug: string, businessId: string) {
  const refresh = useRefreshAccounts(businessId);
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: PaymentAccountPatch }) =>
      apiFetch<PaymentAccount>(`${base(slug)}/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: patch,
      }),
    onSuccess: refresh,
  });
}
