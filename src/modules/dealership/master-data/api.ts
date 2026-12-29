'use client';

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { apiFetch } from '@/core/api/client';
import { ApiError } from '@/core/api/errors';
import { dealershipKeys } from '../keys';
import { CUSTOMER_REFRESH } from '../sales/refresh';
import { unitsQuery } from './units-query';
import type {
  ActiveFilter,
  Area,
  Category,
  Customer,
  ListParams,
  Page,
  Product,
  SrAssignment,
  CustomerSummary,
  CustomerSummaryFilters,
  SrMonth,
  SrPerformancePage,
  SrTargetInput,
  SrRef,
  SrStatus,
  Supplier,
  SupplierLedgerPage,
  SupplierSummary,
  TerritoryLevel,
  TerritoryScope,
  TerritoryTree,
} from './types';

export { dealershipKeys };

const base = (slug: string) => `/b/${encodeURIComponent(slug)}`;

/**
 * Only set filters go into the key and the URL (`page` defaults to 1, `active` to true). The cards
 * above a list take the same filters without a page (`withPage` false).
 */
export function cleanParams(params: ListParams, withPage = true) {
  const out: Record<string, string | number> = {};
  if (params.search) out.search = params.search;
  if (params.categoryId) out.categoryId = params.categoryId;
  if (params.areaId) out.areaId = params.areaId;
  if (params.zoneId) out.zoneId = params.zoneId;
  if (params.territoryId) out.territoryId = params.territoryId;
  if (params.routeId) out.routeId = params.routeId;
  if (params.marketId) out.marketId = params.marketId;
  if (params.hasArea) out.hasArea = params.hasArea;
  if (params.srId) out.srId = params.srId;
  if (params.sort) out.sort = params.sort;
  if (params.active && params.active !== 'true') out.active = params.active;
  if (params.hasDue) out.hasDue = params.hasDue;
  if (withPage) out.page = params.page ?? 1;
  return out;
}

// ---- Units & categories ----

export function useUnits(slug: string, businessId: string) {
  return useQuery(unitsQuery(slug, businessId));
}

/** In their own order for the lists of a form; `newest` (the last one added first) for the page. */
export function useCategories(
  slug: string,
  businessId: string,
  active: ActiveFilter = 'true',
  sort: 'name' | 'newest' = 'name',
) {
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'categories', { active, sort }),
    queryFn: ({ signal }) =>
      apiFetch<{ items: Category[] }>(`${base(slug)}/product-categories`, {
        query: { active, sort },
        signal,
      }).then((r) => r.items),
    staleTime: 5 * 60_000, // business settings: rarely change, wanted by four pages
  });
}

function useInvalidate(businessId: string) {
  const queryClient = useQueryClient();
  return (...entities: string[]) =>
    Promise.all(
      entities.map((entity) =>
        queryClient.invalidateQueries({ queryKey: dealershipKeys.entity(businessId, entity) }),
      ),
    );
}

/** A 404 means the list on screen is stale: refresh that entity too. */
const refreshOn404 = (refresh: () => Promise<unknown>) => (error: unknown) =>
  error instanceof ApiError && error.status === 404 ? refresh() : undefined;

export type CategoryInput = { nameEn?: string; nameBn?: string; sortOrder?: number };
export type CategoryPatch = CategoryInput & { isActive?: boolean; reason?: string };

export function useSaveCategory(slug: string, businessId: string) {
  const invalidate = useInvalidate(businessId);
  const refresh = () => invalidate('categories', 'products');
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: CategoryPatch }) =>
      id
        ? apiFetch<Category>(`${base(slug)}/product-categories/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body,
          })
        : apiFetch<Category>(`${base(slug)}/product-categories`, { method: 'POST', body }),
    onSuccess: refresh,
    onError: refreshOn404(refresh),
  });
}

// ---- Customer areas ----

/** In sort order (the group order) for a form's list; `newest` for the management page. */
export function useAreas(
  slug: string,
  businessId: string,
  active: ActiveFilter = 'true',
  sort: 'name' | 'newest' = 'name',
  enabled = true,
) {
  return useQuery({
    enabled,
    queryKey: dealershipKeys.list(businessId, 'areas', { active, sort }),
    queryFn: ({ signal }) =>
      apiFetch<{ items: Area[] }>(`${base(slug)}/customer-areas`, {
        query: { active, sort },
        signal,
      }).then((r) => r.items),
    staleTime: 5 * 60_000, // business settings: rarely change, wanted by the customer form and list
  });
}

export type AreaInput = {
  nameEn?: string;
  nameBn?: string;
  sortOrder?: number;
  territoryId?: string | null;
};
export type AreaPatch = AreaInput & { isActive?: boolean; reason?: string };

/** What a save on the territory tree refreshes: the tree, the area lists and customers' places. */
const TERRITORY_REFRESH = ['territory', 'areas', 'customers'] as const;

export function useSaveArea(slug: string, businessId: string) {
  const invalidate = useInvalidate(businessId);
  // The area list and the tree, plus customers (a row's area, territory and zone may change).
  const refresh = () => invalidate(...TERRITORY_REFRESH);
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: AreaPatch }) =>
      id
        ? apiFetch<Area>(`${base(slug)}/customer-areas/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body,
          })
        : apiFetch<Area>(`${base(slug)}/customer-areas`, { method: 'POST', body }),
    onSuccess: refresh,
    onError: refreshOn404(refresh),
  });
}

// ---- Territory tree (zone → territory → area → route → market) ----

/**
 * `GET territory`: the whole tree in one read (small lists, not paged). Needs `territory.view`;
 * pass `enabled: false` without it. Under `territory`, refreshed by any save on the tree.
 */
export function useTerritoryTree(
  slug: string,
  businessId: string,
  active: ActiveFilter = 'true',
  enabled = true,
) {
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'territory', { active }),
    queryFn: ({ signal }) =>
      apiFetch<TerritoryTree>(`${base(slug)}/territory`, { query: { active }, signal }),
    staleTime: 5 * 60_000, // business settings: rarely change, wanted by the form and the lists
    enabled,
  });
}

/** The levels saved through `zones`, `territories`, `routes`, `markets` (areas: useSaveArea). */
export type TreeLevel = Exclude<TerritoryLevel, 'area'>;
const LEVEL_PATH: Record<TreeLevel, string> = {
  zone: 'zones',
  territory: 'territories',
  route: 'routes',
  market: 'markets',
};

export type LevelPatch = {
  nameEn?: string;
  nameBn?: string;
  sortOrder?: number;
  isActive?: boolean;
  reason?: string;
  zoneId?: string | null;
  areaId?: string;
  routeId?: string;
  /** Zone create only: also make a territory of the same names inside it. */
  alsoTerritory?: boolean;
};

export function useSaveLevel(slug: string, businessId: string, level: TreeLevel) {
  const invalidate = useInvalidate(businessId);
  const refresh = () => invalidate(...TERRITORY_REFRESH);
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: LevelPatch }) =>
      id
        ? apiFetch<{ id: string; nameEn: string; nameBn: string }>(
            `${base(slug)}/${LEVEL_PATH[level]}/${encodeURIComponent(id)}`,
            { method: 'PATCH', body },
          )
        : apiFetch<{ id: string; nameEn: string; nameBn: string }>(
            `${base(slug)}/${LEVEL_PATH[level]}`,
            {
              method: 'POST',
              body,
            },
          ),
    onSuccess: refresh,
    onError: refreshOn404(refresh),
  });
}

// ---- Salesmen (SR) in charge of areas and territories (phase 2) ----

const SR_REFRESH = ['territory', 'srAssignments', 'customers', 'territoryScope'] as const;

export type SrAssignmentParams = {
  status: SrStatus;
  page: number;
};

/** History and current charges, paged 10, newest first. */
export function useSrAssignments(slug: string, businessId: string, params: SrAssignmentParams) {
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'srAssignments', params),
    queryFn: ({ signal }) =>
      apiFetch<Page<SrAssignment>>(`${base(slug)}/sr-assignments`, {
        query: { status: params.status, page: params.page },
        signal,
      }),
    placeholderData: keepPreviousData,
  });
}

/** Active salesmen who can be put in charge (`sr.assign`); a short list, by name. */
export function useSalesmen(slug: string, businessId: string, enabled = true) {
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'salesmen', {}),
    queryFn: ({ signal }) =>
      apiFetch<{ items: SrRef[] }>(`${base(slug)}/sr-assignments/salesmen`, { signal }).then(
        (r) => r.items,
      ),
    staleTime: 5 * 60_000,
    enabled,
  });
}

/** The areas the signed-in person works in: all, or a salesman's own (for the customer form). */
export function useTerritoryScope(slug: string, businessId: string) {
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'territoryScope', {}),
    queryFn: ({ signal }) => apiFetch<TerritoryScope>(`${base(slug)}/territory-scope`, { signal }),
    staleTime: 5 * 60_000,
  });
}

export interface AssignSrInput {
  userId: string;
  areaId?: string;
  territoryId?: string;
  /** Hand over from whoever is in charge now. */
  replace?: boolean;
}

export function useAssignSr(slug: string, businessId: string) {
  const invalidate = useInvalidate(businessId);
  return useMutation({
    mutationFn: (body: AssignSrInput) =>
      apiFetch<SrAssignment>(`${base(slug)}/sr-assignments`, { method: 'POST', body }),
    onSuccess: () => invalidate(...SR_REFRESH),
  });
}

export function useEndSrAssignment(slug: string, businessId: string) {
  const invalidate = useInvalidate(businessId);
  const refresh = () => invalidate(...SR_REFRESH);
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiFetch<SrAssignment>(`${base(slug)}/sr-assignments/${encodeURIComponent(id)}/end`, {
        method: 'POST',
        body: { reason },
      }),
    onSuccess: refresh,
    // Already ended or gone: the tree on screen is stale.
    onError: (error: unknown) =>
      error instanceof ApiError && (error.status === 404 || error.status === 409)
        ? refresh()
        : undefined,
  });
}

// ---- Products ----

export function useProducts(slug: string, businessId: string, params: ListParams) {
  const clean = cleanParams(params);
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'products', clean),
    queryFn: ({ signal }) =>
      apiFetch<Page<Product>>(`${base(slug)}/products`, { query: clean, signal }),
    placeholderData: keepPreviousData,
  });
}

/**
 * Pick-lists that load the next page (10 rows, as the API sends) when scrolled to the end. The
 * key sits under the same entity as the plain list, so a save that refreshes `products` or
 * `customers` refreshes these too, and nothing else. In name order: the lists of the pages show
 * the last one added first, but a name is easier found in a list by name.
 */
function nextPage<T>(last: Page<T>) {
  return last.page * last.pageSize < last.total ? last.page + 1 : undefined;
}

export function useInfiniteProducts(
  slug: string,
  businessId: string,
  params: Omit<ListParams, 'page'>,
) {
  const clean = cleanParams(params);
  delete clean.page;
  return useInfiniteQuery({
    queryKey: dealershipKeys.list(businessId, 'products', { ...clean, scroll: true }),
    queryFn: ({ pageParam, signal }) =>
      apiFetch<Page<Product>>(`${base(slug)}/products`, {
        query: { ...clean, page: pageParam, sort: 'name' },
        signal,
      }),
    initialPageParam: 1,
    getNextPageParam: nextPage,
  });
}

export function useInfiniteCustomers(
  slug: string,
  businessId: string,
  params: Omit<ListParams, 'page'>,
) {
  const clean = cleanParams(params);
  delete clean.page;
  return useInfiniteQuery({
    queryKey: dealershipKeys.list(businessId, 'customers', { ...clean, scroll: true }),
    queryFn: ({ pageParam, signal }) =>
      apiFetch<Page<Customer>>(`${base(slug)}/customers`, {
        query: { ...clean, page: pageParam, sort: 'name' },
        signal,
      }),
    initialPageParam: 1,
    getNextPageParam: nextPage,
  });
}

export function useProduct(slug: string, businessId: string, id: string) {
  return useQuery({
    queryKey: dealershipKeys.detail(businessId, 'products', id),
    queryFn: ({ signal }) =>
      apiFetch<Product>(`${base(slug)}/products/${encodeURIComponent(id)}`, { signal }),
  });
}

export type ProductInput = {
  categoryId?: string;
  nameEn?: string;
  nameBn?: string;
  unitKey?: string;
  isActive?: boolean;
  reason?: string;
};

export function useSaveProduct(slug: string, businessId: string) {
  const invalidate = useInvalidate(businessId);
  const refresh = () => invalidate('products');
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: ProductInput }) =>
      id
        ? apiFetch<Product>(`${base(slug)}/products/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body,
          })
        : apiFetch<Product>(`${base(slug)}/products`, { method: 'POST', body }),
    onSuccess: refresh,
    onError: refreshOn404(refresh),
  });
}

// ---- Customers ----

export function useCustomers(slug: string, businessId: string, params: ListParams) {
  const clean = cleanParams(params);
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'customers', clean),
    queryFn: ({ signal }) =>
      apiFetch<Page<Customer>>(`${base(slug)}/customers`, { query: clean, signal }),
    placeholderData: keepPreviousData,
  });
}

/**
 * The cards above the customer list. Keyed under `customers`, so every save that refreshes the
 * customers (orders, deliveries, collections, balance edits) refreshes the cards too.
 */
export function useCustomerSummary(
  slug: string,
  businessId: string,
  filters: CustomerSummaryFilters,
  enabled = true,
) {
  const clean = cleanParams(filters, false);
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'customers', { summary: true, ...clean }),
    queryFn: ({ signal }) =>
      apiFetch<CustomerSummary>(`${base(slug)}/customers/summary`, { query: clean, signal }),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useCustomer(slug: string, businessId: string, id: string, enabled = true) {
  return useQuery({
    queryKey: dealershipKeys.detail(businessId, 'customers', id),
    queryFn: ({ signal }) =>
      apiFetch<Customer>(`${base(slug)}/customers/${encodeURIComponent(id)}`, { signal }),
    enabled: enabled && Boolean(id),
  });
}

export type CustomerInput = {
  nameEn?: string;
  nameBn?: string | null;
  phone?: string;
  address?: string | null;
  areaId?: string | null;
  routeId?: string | null;
  marketId?: string | null;
  openingBalance?: string;
  creditLimit?: string | null;
  isActive?: boolean;
  reason?: string;
};

export function useSaveCustomer(slug: string, businessId: string) {
  const invalidate = useInvalidate(businessId);
  // The tree too: its customer counts follow a customer's place.
  const refresh = () => invalidate(...CUSTOMER_REFRESH, 'territory');
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: CustomerInput }) =>
      id
        ? apiFetch<Customer>(`${base(slug)}/customers/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body,
          })
        : apiFetch<Customer>(`${base(slug)}/customers`, { method: 'POST', body }),
    onSuccess: refresh,
    onError: refreshOn404(refresh),
  });
}

// ---- Suppliers ----

export function useSuppliers(slug: string, businessId: string, params: ListParams) {
  const clean = cleanParams(params);
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'suppliers', clean),
    queryFn: ({ signal }) =>
      apiFetch<Page<Supplier>>(`${base(slug)}/suppliers`, { query: clean, signal }),
    placeholderData: keepPreviousData,
  });
}

/**
 * Every supplier in name order, for a dropdown: the API sends ten a page, and a business has a
 * few dozen at most. Under `suppliers`, so a save that refreshes the list refreshes this too.
 */
export function useSupplierOptions(slug: string, businessId: string, active: ActiveFilter) {
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'suppliers', { active, options: true }),
    queryFn: async ({ signal }) => {
      const read = (page: number) =>
        apiFetch<Page<Supplier>>(`${base(slug)}/suppliers`, {
          query: { active, page, sort: 'name' },
          signal,
        });
      const first = await read(1);
      const pages = Math.ceil(first.total / first.pageSize);
      const rest = await Promise.all(
        Array.from({ length: Math.max(0, pages - 1) }, (_, i) => read(i + 2)),
      );
      return [first, ...rest].flatMap((page) => page.items);
    },
  });
}

/** Under `suppliers`, so whatever refreshes the list refreshes these totals. */
export function useSupplierSummary(slug: string, businessId: string, enabled: boolean) {
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'suppliers', { summary: true }),
    queryFn: ({ signal }) =>
      apiFetch<SupplierSummary>(`${base(slug)}/suppliers/summary`, { signal }),
    enabled,
  });
}

export function useInfiniteSuppliers(
  slug: string,
  businessId: string,
  params: Omit<ListParams, 'page'>,
) {
  const clean = cleanParams(params);
  delete clean.page;
  return useInfiniteQuery({
    queryKey: dealershipKeys.list(businessId, 'suppliers', { ...clean, scroll: true }),
    queryFn: ({ pageParam, signal }) =>
      apiFetch<Page<Supplier>>(`${base(slug)}/suppliers`, {
        query: { ...clean, page: pageParam, sort: 'name' },
        signal,
      }),
    initialPageParam: 1,
    getNextPageParam: nextPage,
  });
}

export function useSupplier(slug: string, businessId: string, id: string, enabled = true) {
  return useQuery({
    queryKey: dealershipKeys.detail(businessId, 'suppliers', id),
    queryFn: ({ signal }) =>
      apiFetch<Supplier>(`${base(slug)}/suppliers/${encodeURIComponent(id)}`, { signal }),
    enabled: enabled && Boolean(id),
  });
}

export type SupplierInput = {
  nameEn?: string;
  nameBn?: string;
  phone?: string | null;
  address?: string | null;
  openingBalance?: string;
  creditLimit?: string | null;
  isActive?: boolean;
  reason?: string;
};

export function useSaveSupplier(slug: string, businessId: string) {
  const invalidate = useInvalidate(businessId);
  // A typed balance is part of what the business owes (the Capital & Fund page)
  // and of the combined report's supplier section.
  const refresh = () => invalidate('suppliers', 'fundPosition', 'reportsCombined');
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: SupplierInput }) =>
      id
        ? apiFetch<Supplier>(`${base(slug)}/suppliers/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body,
          })
        : apiFetch<Supplier>(`${base(slug)}/suppliers`, { method: 'POST', body }),
    onSuccess: refresh,
    onError: refreshOn404(refresh),
  });
}

export interface SupplierLedgerFilters {
  from?: string;
  to?: string;
  page?: number;
}

export function useSupplierLedger(
  slug: string,
  businessId: string,
  supplierId: string,
  filters: SupplierLedgerFilters,
) {
  const query: Record<string, string | number> = { page: filters.page ?? 1 };
  if (filters.from) query.from = filters.from;
  if (filters.to) query.to = filters.to;
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'supplierLedger', { supplierId, ...query }),
    queryFn: ({ signal }) =>
      apiFetch<SupplierLedgerPage>(
        `${base(slug)}/suppliers/${encodeURIComponent(supplierId)}/ledger`,
        { query, signal },
      ),
    placeholderData: keepPreviousData,
  });
}

// ---- Salesmen's monthly targets (territory phase 4) ----

/** Every salesman's month, 10 a page (`sr.performance.view`); no month means this month. */
export function useSrPerformance(
  slug: string,
  businessId: string,
  params: { month?: string; page: number },
) {
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'srPerformance', params),
    queryFn: ({ signal }) =>
      apiFetch<SrPerformancePage>(`${base(slug)}/sr-performance`, {
        query: { ...(params.month ? { month: params.month } : {}), page: params.page },
        signal,
      }),
    placeholderData: keepPreviousData,
  });
}

/** One salesman's month, for their page (`sr.performance.view`). */
export function useSrMonth(
  slug: string,
  businessId: string,
  userId: string,
  month?: string,
  enabled = true,
) {
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'srPerformance', { userId, month }),
    queryFn: ({ signal }) =>
      apiFetch<SrMonth & { month: string }>(
        `${base(slug)}/sr-performance/${encodeURIComponent(userId)}`,
        { query: month ? { month } : {}, signal },
      ),
    enabled: enabled && Boolean(userId),
    placeholderData: keepPreviousData,
  });
}

/** A salesman's own month. */
export function useMySrMonth(slug: string, businessId: string, month?: string, enabled = true) {
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'srPerformance', { mine: true, month }),
    queryFn: ({ signal }) =>
      apiFetch<SrMonth & { month: string }>(`${base(slug)}/sr-performance/me`, {
        query: month ? { month } : {},
        signal,
      }),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useSetSrTarget(slug: string, businessId: string) {
  const invalidate = useInvalidate(businessId);
  return useMutation({
    mutationFn: (input: SrTargetInput) =>
      apiFetch<SrMonth & { month: string }>(`${base(slug)}/sr-targets`, {
        method: 'PUT',
        body: input,
      }),
    onSuccess: () => invalidate('srPerformance'),
  });
}
