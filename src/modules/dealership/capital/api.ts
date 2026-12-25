'use client';

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { useRef } from 'react';
import { apiFetch } from '@/core/api/client';
import { ApiError } from '@/core/api/errors';
import { useSession } from '@/core/auth/session-context';
import { dealershipKeys } from '../master-data/api';
import type { Page } from '../master-data/types';
import { useExpenseMethods } from '../expenses/api';
import { useSupplierPaymentMethods } from '../purchases/api';
import { useCollectionMethods } from '../sales/api';
import type {
  CapitalEntry,
  CapitalFilters,
  CapitalInput,
  FundControl,
  FundPosition,
  FundSettings,
  FundTransfer,
  InterBusiness,
  MethodTransfer,
  MethodTransferFilters,
  MethodTransferInput,
  Investor,
  InvestorFilters,
  InvestorInput,
  InvestorPage,
  InvestorPatch,
  TransferFilters,
  TransferInput,
} from './types';
import { ACCOUNT_MONEY } from '../bank-accounts/keys';

const base = (slug: string) => `/b/${encodeURIComponent(slug)}`;

/**
 * What every money movement here touches (docs/API.md §১৪-গ): it lands in the business's one
 * ledger, so the cash book, Accounts, the combined report's cash figures and the dashboard
 * follow, and so do the fund position and the inter-business account.
 */
export const MONEY_REFRESH = [
  'interBusiness',
  'cashBook',
  'accountsSummary',
  'accountsLedger',
  'reportsCombined',
  'dashboardFinance',
  'dashboardCashbook',
  ...ACCOUNT_MONEY,
] as const;
// An entry or a transfer changes the investors' counts and totals too.
export const CAPITAL_REFRESH = ['capital', 'investors', ...MONEY_REFRESH] as const;
export const TRANSFER_REFRESH = ['fundTransfers', 'investors', ...MONEY_REFRESH] as const;
// A move between methods changes what each pocket holds, never the total (docs/API.md §১৪-গ).
export const METHOD_TRANSFER_REFRESH = ['methodTransfers', ...MONEY_REFRESH] as const;
/** A renamed or switched-off investor shows on its entries as well. */
export const INVESTOR_REFRESH = ['investors', 'capital'] as const;
/** Only the fund-control switch changes; what the business holds is untouched. */
export const SETTINGS_REFRESH = ['fundPosition'] as const;

function invalidateEntities(
  queryClient: QueryClient,
  businessId: string,
  entities: readonly string[],
) {
  return Promise.all(
    entities.map((entity) =>
      queryClient.invalidateQueries({ queryKey: dealershipKeys.entity(businessId, entity) }),
    ),
  );
}

/** Only set filters reach the key and the query string. */
function clean<T extends { page: number }>(filters: T, keys: readonly (keyof T)[]) {
  const out: Record<string, string | number> = { page: filters.page };
  for (const key of keys) {
    const value = filters[key];
    if (typeof value === 'string' && value) out[String(key)] = value;
  }
  return out;
}

// ---- Methods ----

/**
 * Every way money may move in or out of the business: the collection, expense and supplier
 * payment lists together, exactly as jesan-api accepts them for a capital entry or a transfer.
 * Each list needs its own permission (the platform owner holds all three), so one that is
 * refused is left out instead of failing the form.
 */
export function useFundMethods(slug: string, businessId: string, enabled = true) {
  const collection = useCollectionMethods(slug, businessId, enabled);
  const expense = useExpenseMethods(slug, businessId, enabled);
  const supplier = useSupplierPaymentMethods(slug, businessId, enabled);
  const lists = [collection, expense, supplier];
  const data = [...new Set(lists.flatMap((list) => list.data ?? []))];
  return {
    data,
    isPending: lists.some((list) => list.isPending && list.fetchStatus !== 'idle'),
    isError: lists.every((list) => list.isError),
    error: lists.find((list) => list.isError)?.error ?? null,
    refetch: () => Promise.all(lists.map((list) => list.refetch())),
  };
}

// ---- Fund position, inter-business account and fund control ----

interface PositionOptions {
  check?: boolean;
  enabled?: boolean;
  /** The server's own request for the same answer; used for the first read only. */
  early?: Promise<FundPosition | null>;
}

/** Hands `early` out once; every later read must ask the API again. */
function useOnce<T>(early: Promise<T | null> | undefined) {
  const left = useRef(early);
  return () => {
    const answer = left.current;
    left.current = undefined;
    return answer;
  };
}

/**
 * Where the business stands today. `check` adds the profit cross-check, the slow part of the
 * answer (docs/API.md §১৪-গ), so the page asks for it only when the owner presses the button.
 */
export function useFundPosition(
  slug: string,
  businessId: string,
  { check = false, enabled = true, early }: PositionOptions = {},
) {
  const takeEarly = useOnce(early);
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'fundPosition', { check }),
    queryFn: async ({ signal }) =>
      (await takeEarly()) ??
      apiFetch<FundPosition>(`${base(slug)}/fund/position`, {
        query: { check: String(check) },
        signal,
      }),
    enabled,
  });
}

export function useInterBusiness(
  slug: string,
  businessId: string,
  early?: Promise<InterBusiness | null>,
) {
  const takeEarly = useOnce(early);
  return useQuery({
    queryKey: dealershipKeys.entity(businessId, 'interBusiness'),
    queryFn: async ({ signal }) =>
      (await takeEarly()) ??
      apiFetch<InterBusiness>(`${base(slug)}/fund/inter-business`, { signal }),
  });
}

export function useUpdateFundControl(slug: string, businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (fundControl: FundControl) =>
      apiFetch<FundSettings>(`${base(slug)}/fund/settings`, {
        method: 'PATCH',
        body: { fundControl },
      }),
    onSuccess: ({ fundControl }) => {
      // Said at once and from the answer itself: the refresh below may fail, the switch did not.
      queryClient.setQueriesData<FundPosition>(
        { queryKey: dealershipKeys.entity(businessId, 'fundPosition') },
        (position) => position && { ...position, fundControl },
      );
      return invalidateEntities(queryClient, businessId, SETTINGS_REFRESH);
    },
  });
}

// ---- Investors ----

const INVESTOR_FILTER_KEYS = ['search', 'active', 'sort'] as const;

export function useInvestors(
  slug: string,
  businessId: string,
  filters: InvestorFilters,
  enabled = true,
) {
  const query = clean(filters, INVESTOR_FILTER_KEYS);
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'investors', query),
    queryFn: ({ signal }) => apiFetch<InvestorPage>(`${base(slug)}/investors`, { query, signal }),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useInvestor(slug: string, businessId: string, id: string) {
  return useQuery({
    queryKey: dealershipKeys.detail(businessId, 'investors', id),
    queryFn: ({ signal }) =>
      apiFetch<Investor>(`${base(slug)}/investors/${encodeURIComponent(id)}`, { signal }),
  });
}

/** Another business of the owner, as an investor of this one (read from the transfers). */
export function useBusinessInvestor(slug: string, businessId: string, businessSlug: string) {
  return useQuery({
    queryKey: dealershipKeys.detail(businessId, 'investors', `business:${businessSlug}`),
    queryFn: ({ signal }) =>
      apiFetch<Investor>(
        `${base(slug)}/investors/from-business/${encodeURIComponent(businessSlug)}`,
        { signal },
      ),
  });
}

export function useCreateInvestor(slug: string, businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: { input: InvestorInput; idempotencyKey: string }) =>
      apiFetch<Investor>(`${base(slug)}/investors`, {
        method: 'POST',
        body: input,
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
    onSuccess: () => invalidateEntities(queryClient, businessId, ['investors']),
  });
}

export function useUpdateInvestor(slug: string, businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: InvestorPatch }) =>
      apiFetch<Investor>(`${base(slug)}/investors/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: patch,
      }),
    onSuccess: () => invalidateEntities(queryClient, businessId, INVESTOR_REFRESH),
  });
}

// ---- Capital entries ----

const CAPITAL_FILTER_KEYS = ['kind', 'status', 'investorId', 'from', 'to'] as const;

export function useCapitalEntries(slug: string, businessId: string, filters: CapitalFilters) {
  const query = clean(filters, CAPITAL_FILTER_KEYS);
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'capital', query),
    queryFn: ({ signal }) =>
      apiFetch<Page<CapitalEntry>>(`${base(slug)}/capital`, { query, signal }),
    placeholderData: keepPreviousData,
  });
}

export function useCapitalEntry(slug: string, businessId: string, id: string) {
  return useQuery({
    queryKey: dealershipKeys.detail(businessId, 'capital', id),
    queryFn: ({ signal }) =>
      apiFetch<CapitalEntry>(`${base(slug)}/capital/${encodeURIComponent(id)}`, { signal }),
  });
}

export function useCreateCapitalEntry(slug: string, businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: { input: CapitalInput; idempotencyKey: string }) =>
      apiFetch<CapitalEntry>(`${base(slug)}/capital`, {
        method: 'POST',
        body: input,
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
    onSuccess: () => invalidateEntities(queryClient, businessId, CAPITAL_REFRESH),
  });
}

export function useVoidCapitalEntry(slug: string, businessId: string) {
  const queryClient = useQueryClient();
  const refresh = () => invalidateEntities(queryClient, businessId, CAPITAL_REFRESH);
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiFetch<CapitalEntry>(`${base(slug)}/capital/${encodeURIComponent(id)}/void`, {
        method: 'POST',
        body: { reason },
      }),
    onSuccess: refresh,
    // A 409 (`FUND_INSUFFICIENT`, already void) leaves the list showing stale state too.
    onError: (error) =>
      error instanceof ApiError && (error.status === 404 || error.status === 409)
        ? refresh()
        : undefined,
  });
}

// ---- Transfers between businesses ----

const TRANSFER_FILTER_KEYS = ['kind', 'side', 'status', 'counterpart', 'from', 'to'] as const;

export function useFundTransfers(slug: string, businessId: string, filters: TransferFilters) {
  const query = clean(filters, TRANSFER_FILTER_KEYS);
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'fundTransfers', query),
    queryFn: ({ signal }) =>
      apiFetch<Page<FundTransfer>>(`${base(slug)}/fund-transfers`, { query, signal }),
    placeholderData: keepPreviousData,
  });
}

export function useFundTransfer(slug: string, businessId: string, id: string) {
  return useQuery({
    queryKey: dealershipKeys.detail(businessId, 'fundTransfers', id),
    queryFn: ({ signal }) =>
      apiFetch<FundTransfer>(`${base(slug)}/fund-transfers/${encodeURIComponent(id)}`, { signal }),
  });
}

/**
 * A transfer moves money in two businesses, so the other business's cached pages are stale too.
 * Its id comes from the session (`GET /auth/me`), which lists every business the owner can enter.
 */
function useRefreshCounterpart() {
  const queryClient = useQueryClient();
  const { businesses } = useSession();
  return (counterpartSlug: string) => {
    const other = businesses.find((b) => b.slug === counterpartSlug);
    return other ? invalidateEntities(queryClient, other.id, TRANSFER_REFRESH) : undefined;
  };
}

export function useCreateFundTransfer(slug: string, businessId: string) {
  const queryClient = useQueryClient();
  const refreshCounterpart = useRefreshCounterpart();
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: { input: TransferInput; idempotencyKey: string }) =>
      apiFetch<FundTransfer>(`${base(slug)}/fund-transfers`, {
        method: 'POST',
        body: input,
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
    onSuccess: (saved) =>
      Promise.all([
        invalidateEntities(queryClient, businessId, TRANSFER_REFRESH),
        refreshCounterpart(saved.counterpart.slug),
      ]),
  });
}

export function useVoidFundTransfer(slug: string, businessId: string) {
  const queryClient = useQueryClient();
  const refreshCounterpart = useRefreshCounterpart();
  const refresh = () => invalidateEntities(queryClient, businessId, TRANSFER_REFRESH);
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiFetch<FundTransfer>(`${base(slug)}/fund-transfers/${encodeURIComponent(id)}/void`, {
        method: 'POST',
        body: { reason },
      }),
    onSuccess: (voided) => Promise.all([refresh(), refreshCounterpart(voided.counterpart.slug)]),
    // `FUND_INSUFFICIENT` / `FUND_TRANSFER_HAS_REPAYMENTS` / already void: the list is stale.
    onError: (error) =>
      error instanceof ApiError && (error.status === 404 || error.status === 409)
        ? refresh()
        : undefined,
  });
}

// ---- Moves between the business's own methods (cash, bank, ...) ----

const METHOD_TRANSFER_FILTER_KEYS = ['status', 'from', 'to'] as const;

export function useMethodTransfers(
  slug: string,
  businessId: string,
  filters: MethodTransferFilters,
) {
  const query = clean(filters, METHOD_TRANSFER_FILTER_KEYS);
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'methodTransfers', query),
    queryFn: ({ signal }) =>
      apiFetch<Page<MethodTransfer>>(`${base(slug)}/method-transfers`, { query, signal }),
    placeholderData: keepPreviousData,
  });
}

export function useMethodTransfer(slug: string, businessId: string, id: string) {
  return useQuery({
    queryKey: dealershipKeys.detail(businessId, 'methodTransfers', id),
    queryFn: ({ signal }) =>
      apiFetch<MethodTransfer>(`${base(slug)}/method-transfers/${encodeURIComponent(id)}`, {
        signal,
      }),
  });
}

export function useCreateMethodTransfer(slug: string, businessId: string) {
  const queryClient = useQueryClient();
  const refresh = () => invalidateEntities(queryClient, businessId, METHOD_TRANSFER_REFRESH);
  return useMutation({
    mutationFn: ({
      input,
      idempotencyKey,
    }: {
      input: MethodTransferInput;
      idempotencyKey: string;
    }) =>
      apiFetch<MethodTransfer>(`${base(slug)}/method-transfers`, {
        method: 'POST',
        body: input,
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
    onSuccess: refresh,
    // The pocket may have changed under the form (`FUND_INSUFFICIENT`): what it shows is stale.
    onError: (error) => (error instanceof ApiError && error.status === 409 ? refresh() : undefined),
  });
}

export function useVoidMethodTransfer(slug: string, businessId: string) {
  const queryClient = useQueryClient();
  const refresh = () => invalidateEntities(queryClient, businessId, METHOD_TRANSFER_REFRESH);
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiFetch<MethodTransfer>(`${base(slug)}/method-transfers/${encodeURIComponent(id)}/void`, {
        method: 'POST',
        body: { reason },
      }),
    onSuccess: refresh,
    onError: (error) =>
      error instanceof ApiError && (error.status === 404 || error.status === 409)
        ? refresh()
        : undefined,
  });
}
