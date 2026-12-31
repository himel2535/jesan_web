'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/core/api/client';
import { ApiError } from '@/core/api/errors';
import { MONEY_REFRESH } from '../capital/api';
import { dealershipKeys } from '../master-data/api';
import type {
  BalanceSheet,
  BalanceTotals,
  LoanDetail,
  LoanInput,
  LoanPage,
  RepaymentInput,
  TransactionKind,
  TransactionList,
  TransactionPage,
} from './types';

const base = (slug: string) => `/b/${encodeURIComponent(slug)}`;

/** A loan moves money and debt; its interest is an expense too. */
export const LOAN_REFRESH = ['loans', 'expenses', 'balanceSheet', ...MONEY_REFRESH] as const;

/**
 * The sheet is built from nearly every record of the business, so it is read again each time
 * the page is opened instead of being listed in every other mutation's refresh.
 */
const ALWAYS_FRESH = { staleTime: 0, refetchOnMount: 'always' } as const;

export function useBalanceSheet(
  slug: string,
  businessId: string,
  date: string,
  compareDate: string | undefined,
) {
  const query: Record<string, string> = compareDate ? { date, compareDate } : { date };
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'balanceSheet', query),
    queryFn: ({ signal }) =>
      apiFetch<BalanceSheet>(`${base(slug)}/balance-sheet`, { query, signal }),
    placeholderData: keepPreviousData,
    ...ALWAYS_FRESH,
  });
}

export function useBalanceTransactions(
  slug: string,
  businessId: string,
  filters: {
    list: TransactionList;
    group: TransactionKind;
    from: string | undefined;
    to: string;
    page: number;
    /** Every row at once, for a printed sheet (`page` is ignored). */
    all?: boolean;
  },
  enabled = true,
) {
  const query: Record<string, string | number> = {
    list: filters.list,
    ...(filters.from ? { from: filters.from } : {}),
    to: filters.to,
    page: filters.page,
  };
  if (filters.list === 'in' || filters.list === 'out') query.group = filters.group;
  if (filters.all) query.all = 'true';
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'balanceSheet', { view: 'records', ...query }),
    queryFn: ({ signal }) =>
      apiFetch<TransactionPage>(`${base(slug)}/balance-sheet/transactions`, { query, signal }),
    placeholderData: keepPreviousData,
    enabled,
    ...ALWAYS_FRESH,
  });
}

/** The sales and purchases of a period in one request, without their lists. */
export function useBalanceTotals(
  slug: string,
  businessId: string,
  from: string | undefined,
  to: string,
) {
  const query: Record<string, string> = from ? { from, to } : { to };
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'balanceSheet', { view: 'totals', ...query }),
    queryFn: ({ signal }) =>
      apiFetch<BalanceTotals>(`${base(slug)}/balance-sheet/totals`, { query, signal }),
    placeholderData: keepPreviousData,
    ...ALWAYS_FRESH,
  });
}

/**
 * Every record of one list for the printed sheet. A list longer than one print can hold comes
 * back as its total and count (`complete: false`), so a busy year's balance sheet still prints
 * and the sheet says what it left out.
 */
export function usePrintedTransactions(
  slug: string,
  businessId: string,
  filters: { list: TransactionList; from: string | undefined; to: string },
) {
  const query = { ...filters, group: 'all', page: 1 } as const;
  const every = useBalanceTransactions(slug, businessId, { ...query, all: true });
  const tooLong = every.error instanceof ApiError && every.error.code === 'REPORT_TOO_LARGE';
  const totals = useBalanceTransactions(slug, businessId, query, tooLong);
  const used = tooLong ? totals : every;
  return {
    list: filters.list,
    data: used.data,
    error: used.error,
    refetch: used.refetch,
    complete: !tooLong,
  };
}

export function useLoans(slug: string, businessId: string, page: number) {
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'loans', { page }),
    queryFn: ({ signal }) => apiFetch<LoanPage>(`${base(slug)}/loans`, { query: { page }, signal }),
    placeholderData: keepPreviousData,
  });
}

export function useLoan(slug: string, businessId: string, id: string) {
  return useQuery({
    queryKey: dealershipKeys.detail(businessId, 'loans', id),
    queryFn: ({ signal }) =>
      apiFetch<LoanDetail>(`${base(slug)}/loans/${encodeURIComponent(id)}`, { signal }),
  });
}

function useLoanMutation<T>(businessId: string, run: (input: T) => Promise<LoanDetail>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: () =>
      Promise.all(
        LOAN_REFRESH.map((entity) =>
          queryClient.invalidateQueries({ queryKey: dealershipKeys.entity(businessId, entity) }),
        ),
      ),
  });
}

export function useCreateLoan(slug: string, businessId: string) {
  return useLoanMutation(
    businessId,
    ({ input, idempotencyKey }: { input: LoanInput; idempotencyKey: string }) =>
      apiFetch<LoanDetail>(`${base(slug)}/loans`, {
        method: 'POST',
        body: input,
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
  );
}

export function useRepayLoan(slug: string, businessId: string, loanId: string) {
  return useLoanMutation(
    businessId,
    ({ input, idempotencyKey }: { input: RepaymentInput; idempotencyKey: string }) =>
      apiFetch<LoanDetail>(`${base(slug)}/loans/${encodeURIComponent(loanId)}/repayments`, {
        method: 'POST',
        body: input,
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
  );
}

/** Voids the loan, or one of its repayments when `repaymentId` is given. */
export function useVoidLoan(slug: string, businessId: string, loanId: string) {
  return useLoanMutation(
    businessId,
    ({ repaymentId, reason }: { repaymentId?: string; reason: string }) => {
      const loan = `${base(slug)}/loans/${encodeURIComponent(loanId)}`;
      const path = repaymentId
        ? `${loan}/repayments/${encodeURIComponent(repaymentId)}/void`
        : `${loan}/void`;
      return apiFetch<LoanDetail>(path, { method: 'POST', body: { reason } });
    },
  );
}
