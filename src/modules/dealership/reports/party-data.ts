'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/core/api/client';
import { dealershipKeys } from '../keys';
import { businessPath } from '../statements/data';
import type { AccountRef } from '../bank-accounts/types';

export type PartyKind = 'customer' | 'supplier';

export interface PartyProduct {
  id: string;
  code: string;
  nameEn: string;
  nameBn: string | null;
  unitKey: string;
}

export interface PartyLine {
  product: PartyProduct;
  quantity: string;
  deliveredQuantity?: string;
  remainingQuantity?: string;
  unitPrice?: string;
  lineTotal?: string;
}

export interface PartyOrder {
  id: string;
  code: string;
  date: string;
  deliveryStatus: 'pending' | 'partial' | 'delivered';
  totalQuantity: string;
  totalAmount: string;
  items: PartyLine[];
}

export interface PartyDelivery {
  id: string;
  code: string;
  date: string;
  orderCode: string;
  totalAmount: string;
  items: PartyLine[];
}

export interface PartyPurchase {
  id: string;
  code: string;
  date: string;
  supplierReference: string | null;
  totalAmount?: string;
  paidAmount?: string;
  items: PartyLine[];
}

/** A collection from a customer or a payment to a supplier. */
export interface PartyMoney {
  id: string;
  code: string;
  date: string;
  method: string;
  account?: AccountRef | null;
  amount: string;
  freightAmount?: string;
  reference: string | null;
  note: string | null;
}

export interface Section<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface PartyReport {
  totals: {
    orders?: number;
    orderedQuantity?: string;
    orderedAmount?: string;
    deliveries?: number;
    deliveredQuantity?: string;
    deliveredAmount?: string;
    collections?: number;
    collectedAmount?: string;
    purchases?: number;
    purchasedQuantity?: string;
    purchasedAmount?: string;
    paidAtPurchase?: string;
    payments?: number;
    paymentAmount?: string;
  };
  products: {
    product: PartyProduct;
    orderedQuantity?: string;
    orderedAmount?: string;
    deliveredQuantity?: string;
    deliveredAmount?: string;
    purchasedQuantity?: string;
    purchasedAmount?: string;
  }[];
  /** Each section is absent without its own permission. */
  pendingOrders?: PartyOrder[];
  orders?: Section<PartyOrder>;
  deliveries?: Section<PartyDelivery>;
  collections?: Section<PartyMoney>;
  purchases?: Section<PartyPurchase>;
  payments?: Section<PartyMoney>;
}

export type PartyQuery = Record<string, string | number | undefined>;

/** Everything on one customer or supplier (`GET reports/{customers,suppliers}/:id`). */
export function usePartyReport(
  slug: string,
  businessId: string,
  kind: PartyKind,
  id: string,
  filters: PartyQuery,
) {
  const query = Object.fromEntries(
    Object.entries(filters).filter((entry): entry is [string, string | number] =>
      Boolean(entry[1]),
    ),
  );
  return useQuery({
    queryKey: dealershipKeys.list(businessId, kind === 'customer' ? 'ledger' : 'supplierLedger', {
      report: id,
      ...query,
    }),
    queryFn: ({ signal }) =>
      apiFetch<PartyReport>(`${businessPath(slug)}/reports/${kind}s/${encodeURIComponent(id)}`, {
        query,
        signal,
      }),
    placeholderData: keepPreviousData,
  });
}
