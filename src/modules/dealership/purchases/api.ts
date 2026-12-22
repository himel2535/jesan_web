'use client';

import {
  keepPreviousData,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { apiFetch } from '@/core/api/client';
import { dealershipKeys } from '../master-data/api';
import type { Page } from '../master-data/types';
import type {
  Purchase,
  PurchaseFilters,
  PurchaseInput,
  PurchasePatch,
  PurchaseSummary,
  PurchaseTotals,
  PurchaseTotalsFilters,
  SupplierPayment,
  SupplierPaymentFilters,
  SupplierPaymentInput,
  SupplierPaymentPatch,
} from './types';
import type { PurchaseSummaryRanges } from './shared';
import { ACCOUNT_MONEY } from '../bank-accounts/keys';

const bizBase = (slug: string) => `/b/${encodeURIComponent(slug)}`;
const base = (slug: string) => `${bizBase(slug)}/purchases`;

/** A purchase changes stock and the products' last purchase price: refresh exactly those. */
export const PURCHASE_REFRESH = [
  'purchases',
  'purchasesSummary',
  'stock',
  'products',
  'suppliers',
  'supplierLedger',
  'reportsPurchases',
  'reportsCombined',
  // The dashboard's bags-bought card, financial summary and purchase series.
  'dashboardKpis',
  'dashboardFinance',
  'dashboardMonthly',
  ...ACCOUNT_MONEY,
] as const;

export function useRefreshAfterPurchase(businessId: string) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      PURCHASE_REFRESH.map((entity) =>
        queryClient.invalidateQueries({ queryKey: dealershipKeys.entity(businessId, entity) }),
      ),
    );
}

function cleanFilters(f: PurchaseFilters) {
  const out: Record<string, string | number> = { page: f.page };
  for (const key of ['from', 'to', 'supplierId', 'productId', 'status'] as const) {
    const v = f[key];
    if (v) out[key] = v;
  }
  return out;
}

export function usePurchases(slug: string, businessId: string, filters: PurchaseFilters) {
  const clean = cleanFilters(filters);
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'purchases', clean),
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

/** Exported so a one-off range (e.g. the dashboard's "previous month" trend) can reuse it. */
export function purchaseTotalsQuery(
  slug: string,
  businessId: string,
  filters: PurchaseTotalsFilters,
) {
  const query = { from: filters.from, to: filters.to };
  return {
    queryKey: dealershipKeys.list(businessId, 'purchasesSummary', query),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      apiFetch<PurchaseTotals>(`${base(slug)}/summary`, { query, signal }),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  };
}

/** The KPI cards' four fixed date windows (`total`/`today`/`thisMonth`/`thisFiscalYear`), fetched together. */
export function usePurchasesSummary(
  slug: string,
  businessId: string,
  ranges: PurchaseSummaryRanges,
) {
  const [total, today, thisMonth, thisFiscalYear] = useQueries({
    queries: [
      purchaseTotalsQuery(slug, businessId, ranges.total),
      purchaseTotalsQuery(slug, businessId, ranges.today),
      purchaseTotalsQuery(slug, businessId, ranges.thisMonth),
      purchaseTotalsQuery(slug, businessId, ranges.thisFiscalYear),
    ],
  });
  return { total, today, thisMonth, thisFiscalYear };
}

// ---- Supplier payments ----

/** Only the supplier's balance and ledger move; nothing about stock or purchases itself. */
export const SUPPLIER_PAYMENT_REFRESH = [
  'supplierPayments',
  'suppliers',
  'supplierLedger',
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
