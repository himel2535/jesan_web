'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/core/api/client';
import { ApiError } from '@/core/api/errors';
import { dealershipKeys } from '../keys';
import type { Page } from '../master-data/types';
import {
  DESIGNATION_REFRESH,
  EMPLOYEE_REFRESH,
  SALARY_PAYMENT_REFRESH,
  SALARY_REFRESH,
} from './refresh';
import type {
  Designation,
  DesignationPatch,
  Employee,
  EmployeeFilters,
  EmployeeInput,
  EmployeePatch,
  EmployeeSummary,
  SalaryBatchInput,
  SalaryChange,
  SalaryMonth,
  SalaryMonthly,
  SalaryPayment,
  SalaryPaymentFilters,
  SalaryPaymentInput,
  SalarySummary,
  SetSalaryInput,
} from './types';

const base = (slug: string) => `/b/${encodeURIComponent(slug)}`;

function useInvalidate(businessId: string) {
  const queryClient = useQueryClient();
  return (entities: readonly string[]) =>
    Promise.all(
      entities.map((entity) =>
        queryClient.invalidateQueries({ queryKey: dealershipKeys.entity(businessId, entity) }),
      ),
    );
}

/** A 404 means the list on screen is stale: refresh that entity too. */
const refreshOn404 = (refresh: () => Promise<unknown>) => (error: unknown) =>
  error instanceof ApiError && error.status === 404 ? refresh() : undefined;

/** Only set filters reach the key and the query string. */
function clean(filters: EmployeeFilters) {
  const out: Record<string, string | number> = { page: filters.page, active: filters.active };
  if (filters.search) out['search'] = filters.search;
  if (filters.designationId) out['designationId'] = filters.designationId;
  if (filters.sort) out['sort'] = filters.sort;
  return out;
}

// ---- Designations ----

/** In their own order (`name`) for a form's list; `newest` for the page that manages them. */
export function useDesignations(
  slug: string,
  businessId: string,
  active: 'true' | 'false' | 'all' = 'true',
  sort: 'name' | 'newest' = 'name',
  enabled = true,
) {
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'employeeDesignations', { active, sort }),
    queryFn: ({ signal }) =>
      apiFetch<{ items: Designation[] }>(`${base(slug)}/employee-designations`, {
        query: { active, sort },
        signal,
      }).then((r) => r.items),
    staleTime: 5 * 60_000, // business settings: rarely change, wanted by several pages
    enabled,
  });
}

export function useSaveDesignation(slug: string, businessId: string) {
  const invalidate = useInvalidate(businessId);
  const refresh = () => invalidate(DESIGNATION_REFRESH);
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: DesignationPatch }) =>
      id
        ? apiFetch<Designation>(`${base(slug)}/employee-designations/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body,
          })
        : apiFetch<Designation>(`${base(slug)}/employee-designations`, {
            method: 'POST',
            body,
          }),
    onSuccess: refresh,
    onError: refreshOn404(refresh),
  });
}

// ---- Employees ----

export function useEmployees(
  slug: string,
  businessId: string,
  filters: EmployeeFilters,
  enabled = true,
) {
  const query = clean(filters);
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'employees', query),
    queryFn: ({ signal }) => apiFetch<Page<Employee>>(`${base(slug)}/employees`, { query, signal }),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/**
 * The cards above the list: how many people, and what the month costs. The total is only in the
 * answer with `employee.salary.view`, so the card hides itself rather than showing a blank.
 */
export function useEmployeeSummary(slug: string, businessId: string, enabled = true) {
  return useQuery({
    queryKey: dealershipKeys.entity(businessId, 'employeeSummary'),
    queryFn: ({ signal }) =>
      apiFetch<EmployeeSummary>(`${base(slug)}/employees/summary`, { signal }),
    enabled,
  });
}

export function useEmployee(slug: string, businessId: string, id: string) {
  return useQuery({
    queryKey: dealershipKeys.detail(businessId, 'employees', id),
    queryFn: ({ signal }) =>
      apiFetch<Employee>(`${base(slug)}/employees/${encodeURIComponent(id)}`, { signal }),
  });
}

/** Every change of the agreed pay, newest first (`employee.salary.view`). */
export function useSalaryHistory(slug: string, businessId: string, id: string, page: number) {
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'employeeSalaryHistory', { id, page }),
    queryFn: ({ signal }) =>
      apiFetch<Page<SalaryChange>>(
        `${base(slug)}/employees/${encodeURIComponent(id)}/salary-history`,
        { query: { page }, signal },
      ),
    placeholderData: keepPreviousData,
  });
}

export function useSaveEmployee(slug: string, businessId: string) {
  const invalidate = useInvalidate(businessId);
  const refresh = () => invalidate(EMPLOYEE_REFRESH);
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: EmployeeInput | EmployeePatch }) =>
      id
        ? apiFetch<Employee>(`${base(slug)}/employees/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body,
          })
        : apiFetch<Employee>(`${base(slug)}/employees`, { method: 'POST', body }),
    onSuccess: refresh,
    onError: refreshOn404(refresh),
  });
}

/** Sets the agreed pay; the API writes the history row in the same transaction. */
export function useSetSalary(slug: string, businessId: string) {
  const invalidate = useInvalidate(businessId);
  const refresh = () => invalidate(SALARY_REFRESH);
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: SetSalaryInput }) =>
      apiFetch<Employee>(`${base(slug)}/employees/${encodeURIComponent(id)}/salary`, {
        method: 'POST',
        body,
      }),
    onSuccess: refresh,
    onError: refreshOn404(refresh),
  });
}

/** Nobody is deleted: they are turned off with a reason, and can be turned back on. */
export function useSetEmployeeActive(slug: string, businessId: string) {
  const invalidate = useInvalidate(businessId);
  const refresh = () => invalidate(EMPLOYEE_REFRESH);
  return useMutation({
    mutationFn: ({ id, active, reason }: { id: string; active: boolean; reason: string }) =>
      apiFetch<Employee>(
        `${base(slug)}/employees/${encodeURIComponent(id)}/${active ? 'activate' : 'deactivate'}`,
        { method: 'POST', body: { reason } },
      ),
    onSuccess: refresh,
    onError: refreshOn404(refresh),
  });
}

/** Only set filters reach the key and the query string. */
function cleanPayments(filters: SalaryPaymentFilters) {
  const out: Record<string, string | number> = { page: filters.page };
  for (const key of ['employeeId', 'periodMonth', 'method', 'status', 'from', 'to'] as const) {
    const value = filters[key];
    if (value) out[key] = value;
  }
  return out;
}

/** The methods a salary may be paid by: the business's own list (docs/API.md §১৪-ছ). */
export function useSalaryMethods(slug: string, businessId: string, enabled = true) {
  return useQuery({
    queryKey: dealershipKeys.entity(businessId, 'salaryMethods'),
    queryFn: ({ signal }) =>
      apiFetch<{ items: string[] }>(`${base(slug)}/salary-payments/methods`, { signal }),
    select: (data) => data.items,
    staleTime: 5 * 60_000,
    enabled,
  });
}

export function useSalaryPayments(
  slug: string,
  businessId: string,
  filters: SalaryPaymentFilters,
  enabled = true,
) {
  const query = cleanPayments(filters);
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'salaryPayments', query),
    queryFn: ({ signal }) =>
      apiFetch<Page<SalaryPayment> & { totalAmount?: string }>(`${base(slug)}/salary-payments`, {
        query,
        signal,
      }),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useSalaryPayment(slug: string, businessId: string, id: string) {
  return useQuery({
    queryKey: dealershipKeys.detail(businessId, 'salaryPayments', id),
    queryFn: ({ signal }) =>
      apiFetch<SalaryPayment>(`${base(slug)}/salary-payments/${encodeURIComponent(id)}`, {
        signal,
      }),
  });
}

/** The month's totals; without `periodMonth` it covers every month there has ever been. */
export function useSalarySummary(
  slug: string,
  businessId: string,
  periodMonth?: string,
  enabled = true,
) {
  const query = periodMonth ? { periodMonth } : {};
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'salarySummary', query),
    queryFn: ({ signal }) =>
      apiFetch<SalarySummary>(`${base(slug)}/salary-payments/summary`, { query, signal }),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/** One page of the monthly run: who is owed what this month, and what they have had. */
export function useSalaryMonth(
  slug: string,
  businessId: string,
  filters: { periodMonth?: string; designationId?: string; page: number },
  enabled = true,
) {
  const query: Record<string, string | number> = { page: filters.page };
  if (filters.periodMonth) query['periodMonth'] = filters.periodMonth;
  if (filters.designationId) query['designationId'] = filters.designationId;
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'salaryMonth', query),
    queryFn: ({ signal }) =>
      apiFetch<SalaryMonth>(`${base(slug)}/salary-payments/month`, { query, signal }),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/** Twelve months of salary, by calendar year or by fiscal year. */
export function useSalaryMonthly(
  slug: string,
  businessId: string,
  window: { year?: number; fiscalYear?: number },
  enabled = true,
) {
  const query: Record<string, number> = {};
  if (window.fiscalYear !== undefined) query['fiscalYear'] = window.fiscalYear;
  else if (window.year !== undefined) query['year'] = window.year;
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'salaryMonthly', query),
    queryFn: ({ signal }) =>
      apiFetch<SalaryMonthly>(`${base(slug)}/salary-payments/monthly`, { query, signal }),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useCreateSalaryPayment(slug: string, businessId: string) {
  const invalidate = useInvalidate(businessId);
  return useMutation({
    mutationFn: ({ body, idempotencyKey }: { body: SalaryPaymentInput; idempotencyKey: string }) =>
      apiFetch<{ created: boolean; payment: SalaryPayment }>(`${base(slug)}/salary-payments`, {
        method: 'POST',
        body,
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
    onSuccess: () => invalidate(SALARY_PAYMENT_REFRESH),
  });
}

/** A whole month's run in one call: one transaction, so one wrong line writes nobody. */
export function useCreateSalaryBatch(slug: string, businessId: string) {
  const invalidate = useInvalidate(businessId);
  return useMutation({
    mutationFn: ({ body, idempotencyKey }: { body: SalaryBatchInput; idempotencyKey: string }) =>
      apiFetch<{ created: boolean; payments: SalaryPayment[] }>(
        `${base(slug)}/salary-payments/batch`,
        { method: 'POST', body, headers: { 'Idempotency-Key': idempotencyKey } },
      ),
    onSuccess: () => invalidate(SALARY_PAYMENT_REFRESH),
  });
}

/** Nothing is deleted: the payment, its expense and the ledger line are voided together. */
export function useVoidSalaryPayment(slug: string, businessId: string) {
  const invalidate = useInvalidate(businessId);
  const refresh = () => invalidate(SALARY_PAYMENT_REFRESH);
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiFetch<SalaryPayment>(`${base(slug)}/salary-payments/${encodeURIComponent(id)}/void`, {
        method: 'POST',
        body: { reason },
      }),
    onSuccess: refresh,
    onError: refreshOn404(refresh),
  });
}
