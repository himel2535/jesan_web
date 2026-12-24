import { parsePageParam } from '@/core/ui/pagination-logic';
import type { PurchaseFilters } from './types';

// Not `'use client'`: the server reads the same filters to ask for the first list (early-server.ts).

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Filters live in the URL (?from=&to=&supplierId=&productId=&status=&page=). */
export function parsePurchaseFilters(params: Pick<URLSearchParams, 'get'>): PurchaseFilters {
  const date = (key: string) => {
    const v = params.get(key);
    return v && DATE.test(v) ? v : undefined;
  };
  const status = params.get('status');
  return {
    from: date('from'),
    to: date('to'),
    supplierId: params.get('supplierId') || undefined,
    productId: params.get('productId') || undefined,
    status: status === 'active' || status === 'void' ? status : undefined,
    page: parsePageParam(params.get('page')),
  };
}

/** Only set filters reach the key and the query string, always in the same order. */
export function purchaseListQuery(filters: PurchaseFilters): Record<string, string | number> {
  const out: Record<string, string | number> = { page: filters.page };
  for (const key of ['from', 'to', 'supplierId', 'productId', 'status'] as const) {
    const value = filters[key];
    if (value) out[key] = value;
  }
  return out;
}
