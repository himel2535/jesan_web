'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/core/api/client';
import { useEarlyData } from '@/core/api/early';
import { dealershipKeys } from '../master-data/api';
import type { Page } from '../master-data/types';
import type {
  Purchase,
  PurchaseFilters,
  PurchaseInput,
  PurchasePatch,
  PurchaseSummary,
  PurchaseSummaryWindows,
  PurchaseReturn,
  PurchaseReturnFilters,
  PurchaseReturnInput,
  PurchaseReturnSummary,
  SupplierPayment,
  SupplierPaymentFilters,
  SupplierPaymentInput,
  SupplierPaymentPatch,
} from './types';
import type { EarlyPurchases } from './early-server';
import { purchaseListQuery } from './filters';
import { PURCHASE_REFRESH, PURCHASE_RETURN_REFRESH } from './refresh';
import { ACCOUNT_MONEY } from '../bank-accounts/keys';

const bizBase = (slug: string) => `/b/${encodeURIComponent(slug)}`;
const base = (slug: string) => `${bizBase(slug)}/purchases`;

export function useRefreshAfterPurchase(businessId: string) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      PURCHASE_REFRESH.map((entity) =>
        queryClient.invalidateQueries({ queryKey: dealershipKeys.entity(businessId, entity) }),
      ),
    );
}

/** `early`: the server's answer for the page as it was opened; only for those same filters. */
export function usePurchases(
  slug: string,
  businessId: string,
  filters: PurchaseFilters,
  early?: EarlyPurchases,
) {
  const clean = purchaseListQuery(filters);
  const queryKey = dealershipKeys.list(businessId, 'purchases', clean);
  const isEarly = JSON.stringify(early?.listQuery) === JSON.stringify(clean);
  return useQuery({
    ...useEarlyData(queryKey, isEarly ? early?.list : undefined),
    queryKey,
    queryFn: ({ signal }) => apiFetch<Page<PurchaseSummary>>(base(slug), { query: clean, signal }),
    placeholderData: keepPreviousData,
  });
}

export function useSupplierPaymentMethods(slug: string, businessId: string, enabled = true) {
  return useQuery({
    queryKey: dealershipKeys.entity(businessId, 'supplierPaymentMethods'),
    queryFn: ({ signal }) =>
      apiFetch<{ items: string[] }>(`${bizBase(slug)}/supplier-payment-methods`, { signal }).then(
        (r) => r.items,
      ),
    staleTime: 5 * 60_000,
    enabled,
  });
}

export function usePurchase(slug: string, businessId: string, id: string) {
  return useQuery({
    queryKey: dealershipKeys.detail(businessId, 'purchases', id),
    queryFn: ({ signal }) =>
      apiFetch<Purchase>(`${base(slug)}/${encodeURIComponent(id)}`, { signal }),
  });
}

/** `POST purchases` with one Idempotency-Key per open form (double click / retry safe). */
export function useCreatePurchase(slug: string, businessId: string) {
  const refresh = useRefreshAfterPurchase(businessId);
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: { input: PurchaseInput; idempotencyKey: string }) =>
      apiFetch<Purchase>(base(slug), {
        method: 'POST',
        body: input,
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
    onSuccess: () => refresh(),
  });
}

export function useCorrectPurchase(slug: string, businessId: string) {
  const refresh = useRefreshAfterPurchase(businessId);
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: PurchasePatch }) =>
      apiFetch<Purchase>(`${base(slug)}/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: patch,
      }),
    onSuccess: () => refresh(),
  });
}

export function useVoidPurchase(slug: string, businessId: string) {
  const refresh = useRefreshAfterPurchase(businessId);
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiFetch<Purchase>(`${base(slug)}/${encodeURIComponent(id)}/void`, {
        method: 'POST',
        body: { reason },
      }),
    onSuccess: () => refresh(),
  });
}

/**
 * Every card of the Purchases page in one request (`GET purchases/summary/windows`). Without
 * `product.cost.view` the API leaves the amounts out.
 */
export function usePurchasesSummary(
  slug: string,
  businessId: string,
  early?: Promise<PurchaseSummaryWindows | null>,
) {
  const queryKey = dealershipKeys.entity(businessId, 'purchasesSummary');
  return useQuery({
    ...useEarlyData(queryKey, early),
    queryKey,
    queryFn: ({ signal }) =>
      apiFetch<PurchaseSummaryWindows>(`${base(slug)}/summary/windows`, { signal }),
  });
}

// ---- Supplier payments ----

/** Only what suppliers are owed moves (the combined report shows it too); nothing about stock. */
export const SUPPLIER_PAYMENT_REFRESH = [
  'supplierPayments',
  'suppliers',
  'supplierLedger',
  'reportsCombined',
  ...ACCOUNT_MONEY,
] as const;

function useRefreshSupplierPayments(businessId: string) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      SUPPLIER_PAYMENT_REFRESH.map((entity) =>
        queryClient.invalidateQueries({ queryKey: dealershipKeys.entity(businessId, entity) }),
      ),
    );
}

const SUPPLIER_PAYMENT_FILTER_KEYS = [
  'supplierId',
  'purchaseId',
  'method',
  'status',
  'from',
  'to',
] as const;

function cleanSupplierPaymentFilters(f: SupplierPaymentFilters) {
  const out: Record<string, string | number> = { page: f.page };
  for (const key of SUPPLIER_PAYMENT_FILTER_KEYS) {
    const v = f[key];
    if (v) out[key] = v;
  }
  return out;
}

export function useSupplierPayments(
  slug: string,
  businessId: string,
  filters: SupplierPaymentFilters,
) {
  const query = cleanSupplierPaymentFilters(filters);
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'supplierPayments', query),
    queryFn: ({ signal }) =>
      apiFetch<Page<SupplierPayment>>(`${bizBase(slug)}/supplier-payments`, { query, signal }),
    placeholderData: keepPreviousData,
  });
}

export function useSupplierPayment(slug: string, businessId: string, id: string) {
  return useQuery({
    queryKey: dealershipKeys.detail(businessId, 'supplierPayments', id),
    queryFn: ({ signal }) =>
      apiFetch<SupplierPayment>(`${bizBase(slug)}/supplier-payments/${encodeURIComponent(id)}`, {
        signal,
      }),
  });
}

export function useCreateSupplierPayment(slug: string, businessId: string) {
  const refresh = useRefreshSupplierPayments(businessId);
  return useMutation({
    mutationFn: ({
      input,
      idempotencyKey,
    }: {
      input: SupplierPaymentInput;
      idempotencyKey: string;
    }) =>
      apiFetch<SupplierPayment>(`${bizBase(slug)}/supplier-payments`, {
        method: 'POST',
        body: input,
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
    onSuccess: () => refresh(),
  });
}

export function useCorrectSupplierPayment(slug: string, businessId: string) {
  const refresh = useRefreshSupplierPayments(businessId);
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: SupplierPaymentPatch }) =>
      apiFetch<SupplierPayment>(`${bizBase(slug)}/supplier-payments/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: patch,
      }),
    onSuccess: () => refresh(),
  });
}

export function useVoidSupplierPayment(slug: string, businessId: string) {
  const refresh = useRefreshSupplierPayments(businessId);
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiFetch<SupplierPayment>(
        `${bizBase(slug)}/supplier-payments/${encodeURIComponent(id)}/void`,
        { method: 'POST', body: { reason } },
      ),
    onSuccess: () => refresh(),
  });
}

// ---- Purchase returns ----

const PURCHASE_RETURN_FILTER_KEYS = ['supplierId', 'purchaseId', 'status', 'from', 'to'] as const;

function cleanPurchaseReturnFilters(f: PurchaseReturnFilters) {
  const out: Record<string, string | number> = { page: f.page };
  for (const key of PURCHASE_RETURN_FILTER_KEYS) {
    const v = f[key];
    if (v) out[key] = v;
  }
  return out;
}

function useRefreshPurchaseReturns(businessId: string) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      PURCHASE_RETURN_REFRESH.map((entity) =>
        queryClient.invalidateQueries({ queryKey: dealershipKeys.entity(businessId, entity) }),
      ),
    );
}

export function usePurchaseReturns(
  slug: string,
  businessId: string,
  filters: PurchaseReturnFilters,
) {
  const query = cleanPurchaseReturnFilters(filters);
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'purchaseReturns', query),
    queryFn: ({ signal }) =>
      apiFetch<Page<PurchaseReturnSummary>>(`${bizBase(slug)}/purchase-returns`, { query, signal }),
    placeholderData: keepPreviousData,
  });
}

export function usePurchaseReturn(slug: string, businessId: string, id: string) {
  return useQuery({
    queryKey: dealershipKeys.detail(businessId, 'purchaseReturns', id),
    queryFn: ({ signal }) =>
      apiFetch<PurchaseReturn>(`${bizBase(slug)}/purchase-returns/${encodeURIComponent(id)}`, {
        signal,
      }),
  });
}

export function useCreatePurchaseReturn(slug: string, businessId: string) {
  const refresh = useRefreshPurchaseReturns(businessId);
  return useMutation({
    mutationFn: ({
      input,
      idempotencyKey,
    }: {
      input: PurchaseReturnInput;
      idempotencyKey: string;
    }) =>
      apiFetch<PurchaseReturn>(`${bizBase(slug)}/purchase-returns`, {
        method: 'POST',
        body: input,
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
    onSuccess: () => refresh(),
  });
}

export function useVoidPurchaseReturn(slug: string, businessId: string) {
  const refresh = useRefreshPurchaseReturns(businessId);
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiFetch<PurchaseReturn>(`${bizBase(slug)}/purchase-returns/${encodeURIComponent(id)}/void`, {
        method: 'POST',
        body: { reason },
      }),
    onSuccess: () => refresh(),
  });
}
