import type { ApiGetter } from '@/core/api/client';
import { apiFetch } from '@/core/api/client';
import { dealershipKeys } from '../keys';
import type { UnitsResponse } from './types';

/**
 * The business's product units. A plain factory (no `'use client'`), so a Server Component can
 * start the same query with the server's getter and hand it to the browser (dashboard prefetch).
 */
export function unitsQuery(slug: string, businessId: string, get: ApiGetter = apiFetch) {
  return {
    queryKey: dealershipKeys.entity(businessId, 'units'),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      get<UnitsResponse>(`/b/${encodeURIComponent(slug)}/product-units`, { signal }),
    staleTime: 5 * 60_000, // business settings: rarely change
  };
}
