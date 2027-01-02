'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/core/api/client';
import { useOfflineMutation } from '@/core/offline/hooks';
import { isQueuedRef } from '@/core/offline/queued-records';
import { dealershipKeys } from '../master-data/api';
import type { Page } from '../master-data/types';
import {
  COLLECTION_REFRESH,
  DELIVERY_REFRESH,
  ORDER_CREATE_REFRESH,
  ORDER_REFRESH,
  SALES_RETURN_REFRESH,
} from './refresh';
import type {
  Collection,
  CollectionFilters,
  CollectionInput,
  CollectionPatch,
  CollectionRow,
  CollectionsSummary,
  Delivery,
  DeliveryFilters,
  DeliveryInput,
  DeliveryPatch,
  LedgerFilters,
  LedgerPage,
  Order,
  OrderFilters,
  OrderInput,
  OrderPatch,
  OrderSummary,
  DeliverySummary,
  SalesSummary,
  SalesReturn,
  SalesReturnFilters,
  SalesReturnInput,
  SalesReturnSummary,
} from './types';

const base = (slug: string) => `/b/${encodeURIComponent(slug)}`;

export function useRefreshEntities(businessId: string) {
  const queryClient = useQueryClient();
  return (entities: readonly string[]) =>
    Promise.all(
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

// ---- Orders ----

const PLACE_FILTER_KEYS = ['srId', 'territoryId', 'areaId'] as const;
const ORDER_FILTER_KEYS = ['status', 'customerId', ...PLACE_FILTER_KEYS, 'from', 'to'] as const;

export function ordersQuery(slug: string, businessId: string, filters: OrderFilters) {
  const query = clean(filters, ORDER_FILTER_KEYS);
  return {
    queryKey: dealershipKeys.list(businessId, 'orders', query),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      apiFetch<Page<OrderSummary>>(`${base(slug)}/orders`, { query, signal }),
    placeholderData: keepPreviousData,
  };
}

export function useOrders(slug: string, businessId: string, filters: OrderFilters, enabled = true) {
  return useQuery({ ...ordersQuery(slug, businessId, filters), enabled });
}

export function useOrder(slug: string, businessId: string, id: string) {
  return useQuery({
    queryKey: dealershipKeys.detail(businessId, 'orders', id),
    queryFn: ({ signal }) =>
      apiFetch<Order>(`${base(slug)}/orders/${encodeURIComponent(id)}`, { signal }),
    // An order still in the outbox has no server id yet (see `useQueuedOrder`).
    enabled: !isQueuedRef(id),
  });
}

/** `POST orders` with one Idempotency-Key per open form (double click / retry safe). */
export function useCreateOrder(slug: string, businessId: string) {
  const refresh = useRefreshEntities(businessId);
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: { input: OrderInput; idempotencyKey: string }) =>
      apiFetch<Order>(`${base(slug)}/orders`, {
        method: 'POST',
        body: input,
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
    onSuccess: () => refresh(ORDER_CREATE_REFRESH),
  });
}

export function useCreateOrderOffline(slug: string, businessId: string) {
  return useOfflineMutation<OrderInput, Order>({
    type: 'order',
    endpoint: () => `${base(slug)}/orders`,
    refreshEntities: ORDER_CREATE_REFRESH,
    module: 'dealership',
    slug,
    businessId,
  });
}

export function useCreateCollectionOffline(slug: string, businessId: string) {
  return useOfflineMutation<CollectionInput, Collection>({
    type: 'collection',
    endpoint: () => `${base(slug)}/collections`,
    refreshEntities: COLLECTION_REFRESH,
    module: 'dealership',
    slug,
    businessId,
  });
}

export function useCreateDeliveryOffline(slug: string, businessId: string) {
  return useOfflineMutation<DeliveryInput, Delivery>({
    type: 'delivery',
    endpoint: () => `${base(slug)}/deliveries`,
    // A fare taken at the door is a new collection too (as in `useCreateDelivery`).
    refreshEntities: [...new Set([...DELIVERY_REFRESH, ...COLLECTION_REFRESH])],
    module: 'dealership',
    slug,
    businessId,
  });
}

export function useCorrectOrder(slug: string, businessId: string) {
  const refresh = useRefreshEntities(businessId);
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: OrderPatch }) =>
      apiFetch<Order>(`${base(slug)}/orders/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: patch,
      }),
    onSuccess: () => refresh(ORDER_REFRESH),
  });
}

export function useVoidOrder(slug: string, businessId: string) {
  const refresh = useRefreshEntities(businessId);
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiFetch<Order>(`${base(slug)}/orders/${encodeURIComponent(id)}/void`, {
        method: 'POST',
        body: { reason },
      }),
    onSuccess: () => refresh(ORDER_REFRESH),
  });
}

// ---- Deliveries ----

const DELIVERY_FILTER_KEYS = [
  'orderId',
  'customerId',
  ...PLACE_FILTER_KEYS,
  'status',
  'from',
  'to',
] as const;

export function deliveriesQuery(slug: string, businessId: string, filters: DeliveryFilters) {
  const query = clean(filters, DELIVERY_FILTER_KEYS);
  return {
    queryKey: dealershipKeys.list(businessId, 'deliveries', query),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      apiFetch<Page<DeliverySummary>>(`${base(slug)}/deliveries`, { query, signal }),
    placeholderData: keepPreviousData,
  };
}

export function useDeliveries(
  slug: string,
  businessId: string,
  filters: DeliveryFilters,
  enabled = true,
) {
  return useQuery({ ...deliveriesQuery(slug, businessId, filters), enabled });
}

export function useDelivery(slug: string, businessId: string, id: string) {
  return useQuery({
    queryKey: dealershipKeys.detail(businessId, 'deliveries', id),
    queryFn: ({ signal }) =>
      apiFetch<Delivery>(`${base(slug)}/deliveries/${encodeURIComponent(id)}`, { signal }),
  });
}

export function useCreateDelivery(slug: string, businessId: string) {
  const refresh = useRefreshEntities(businessId);
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: { input: DeliveryInput; idempotencyKey: string }) =>
      apiFetch<Delivery>(`${base(slug)}/deliveries`, {
        method: 'POST',
        body: input,
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
    // A fare taken at the door is a new collection too: only creating touches `collections`.
    onSuccess: () => refresh([...new Set([...DELIVERY_REFRESH, ...COLLECTION_REFRESH])]),
  });
}

export function useCorrectDelivery(slug: string, businessId: string) {
  const refresh = useRefreshEntities(businessId);
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: DeliveryPatch }) =>
      apiFetch<Delivery>(`${base(slug)}/deliveries/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: patch,
      }),
    onSuccess: () => refresh(DELIVERY_REFRESH),
  });
}

export function useVoidDelivery(slug: string, businessId: string) {
  const refresh = useRefreshEntities(businessId);
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiFetch<Delivery>(`${base(slug)}/deliveries/${encodeURIComponent(id)}/void`, {
        method: 'POST',
        body: { reason },
      }),
    onSuccess: () => refresh(DELIVERY_REFRESH),
  });
}

// ---- Collections ----

const COLLECTION_FILTER_KEYS = [
  'customerId',
  'orderId',
  ...PLACE_FILTER_KEYS,
  'method',
  'status',
  'from',
  'to',
] as const;

export function useCollections(
  slug: string,
  businessId: string,
  filters: CollectionFilters,
  enabled = true,
) {
  const query = clean(filters, COLLECTION_FILTER_KEYS);
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'collections', query),
    queryFn: ({ signal }) =>
      apiFetch<Page<CollectionRow>>(`${base(slug)}/collections`, { query, signal }),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useCollection(slug: string, businessId: string, id: string) {
  return useQuery({
    queryKey: dealershipKeys.detail(businessId, 'collections', id),
    queryFn: ({ signal }) =>
      apiFetch<Collection>(`${base(slug)}/collections/${encodeURIComponent(id)}`, { signal }),
  });
}

/** The business's own payment methods; no method name ever lives in code. */
export function useCollectionMethods(slug: string, businessId: string, enabled = true) {
  return useQuery({
    queryKey: dealershipKeys.entity(businessId, 'collection-methods'),
    queryFn: ({ signal }) =>
      apiFetch<{ items: string[] }>(`${base(slug)}/collection-methods`, { signal }).then(
        (r) => r.items,
      ),
    staleTime: 5 * 60_000, // business settings: rarely change
    enabled,
  });
}

export function useCreateCollection(slug: string, businessId: string) {
  const refresh = useRefreshEntities(businessId);
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: { input: CollectionInput; idempotencyKey: string }) =>
      apiFetch<Collection>(`${base(slug)}/collections`, {
        method: 'POST',
        body: input,
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
    onSuccess: () => refresh(COLLECTION_REFRESH),
  });
}

export function useCorrectCollection(slug: string, businessId: string) {
  const refresh = useRefreshEntities(businessId);
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: CollectionPatch }) =>
      apiFetch<Collection>(`${base(slug)}/collections/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: patch,
      }),
    onSuccess: () => refresh(COLLECTION_REFRESH),
  });
}

export function useVoidCollection(slug: string, businessId: string) {
  const refresh = useRefreshEntities(businessId);
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiFetch<Collection>(`${base(slug)}/collections/${encodeURIComponent(id)}/void`, {
        method: 'POST',
        body: { reason },
      }),
    onSuccess: () => refresh(COLLECTION_REFRESH),
  });
}

/**
 * Every card of the Sales page in one request (`GET orders/summary`). The API leaves out a group
 * the user may not see: `sales` without `report.view`, `deliveries` without `delivery.view`.
 */
export function useSalesSummary(slug: string, businessId: string) {
  return useQuery({
    queryKey: dealershipKeys.entity(businessId, 'salesSummary'),
    queryFn: ({ signal }) => apiFetch<SalesSummary>(`${base(slug)}/orders/summary`, { signal }),
  });
}

/** Every card of the Collections page in one request (`GET collections/summary`, `report.view`). */
export function useCollectionsSummary(slug: string, businessId: string) {
  return useQuery({
    queryKey: dealershipKeys.entity(businessId, 'collectionsSummary'),
    queryFn: ({ signal }) =>
      apiFetch<CollectionsSummary>(`${base(slug)}/collections/summary`, { signal }),
  });
}

// ---- Customer ledger ----

export function useCustomerLedger(
  slug: string,
  businessId: string,
  customerId: string,
  filters: LedgerFilters,
) {
  const query = clean(filters, ['from', 'to'] as const);
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'ledger', { customerId, ...query }),
    queryFn: ({ signal }) =>
      apiFetch<LedgerPage>(`${base(slug)}/customers/${encodeURIComponent(customerId)}/ledger`, {
        query,
        signal,
      }),
    placeholderData: keepPreviousData,
  });
}

// ---- Sales returns ----

const SALES_RETURN_FILTER_KEYS = ['customerId', 'deliveryId', 'status', 'from', 'to'] as const;

export function useSalesReturns(slug: string, businessId: string, filters: SalesReturnFilters) {
  const query = clean(filters, SALES_RETURN_FILTER_KEYS);
  return useQuery({
    queryKey: dealershipKeys.list(businessId, 'salesReturns', query),
    queryFn: ({ signal }) =>
      apiFetch<Page<SalesReturnSummary>>(`${base(slug)}/sales-returns`, { query, signal }),
    placeholderData: keepPreviousData,
  });
}

export function useSalesReturn(slug: string, businessId: string, id: string) {
  return useQuery({
    queryKey: dealershipKeys.detail(businessId, 'salesReturns', id),
    queryFn: ({ signal }) =>
      apiFetch<SalesReturn>(`${base(slug)}/sales-returns/${encodeURIComponent(id)}`, { signal }),
  });
}

export function useCreateSalesReturn(slug: string, businessId: string) {
  const refresh = useRefreshEntities(businessId);
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: { input: SalesReturnInput; idempotencyKey: string }) =>
      apiFetch<SalesReturn>(`${base(slug)}/sales-returns`, {
        method: 'POST',
        body: input,
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
    onSuccess: () => refresh(SALES_RETURN_REFRESH),
  });
}

export function useVoidSalesReturn(slug: string, businessId: string) {
  const refresh = useRefreshEntities(businessId);
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiFetch<SalesReturn>(`${base(slug)}/sales-returns/${encodeURIComponent(id)}/void`, {
        method: 'POST',
        body: { reason },
      }),
    onSuccess: () => refresh(SALES_RETURN_REFRESH),
  });
}
