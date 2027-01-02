'use client';

import { useQuery } from '@tanstack/react-query';
import { getEntry } from '@/core/offline/outbox';
import { getCachedReferenceData } from '@/core/offline/reference-data';
import { queuedEntryId } from '@/core/offline/queued-records';
import { queuedLineRef } from '@/core/offline/queued-lines';
import { dealershipKeys } from '../master-data/api';
import type { CustomerRef, Order, OrderInput, ProductRef } from './types';

/**
 * An order still in the outbox, shaped like the API's order so a delivery can be written against
 * it: every line is wholly undelivered, and a line's id is its place (`outbox-line:<n>`), which
 * the sync engine turns into the real id once the order has reached the server. Names come from
 * the customers and products kept on the device. Figures are those the salesman typed; the server
 * still works out every total when it takes the order.
 */
export function useQueuedOrder(businessId: string, ref: string, enabled: boolean, code: string) {
  return useQuery({
    queryKey: dealershipKeys.detail(businessId, 'orders', ref),
    enabled,
    queryFn: async (): Promise<Order> => {
      const entry = await getEntry(queuedEntryId(ref));
      if (!entry || entry.type !== 'order' || entry.status === 'rejected') {
        throw new Error('QUEUED_ORDER_GONE');
      }
      if (entry.status === 'synced') throw new Error('QUEUED_ORDER_SENT');
      const body = entry.body as OrderInput;
      const [customers, products] = await Promise.all([
        getCachedReferenceData(businessId, 'customers'),
        getCachedReferenceData(businessId, 'products'),
      ]);
      const customer = (customers?.data as CustomerRef[] | undefined)?.find(
        (c) => c.id === body.customerId,
      );
      const productById = new Map(
        (products?.data as ProductRef[] | undefined)?.map((p) => [p.id, p]),
      );
      if (!customer) throw new Error('QUEUED_ORDER_CUSTOMER_UNKNOWN');

      const items = body.items.map((line, index) => {
        const product = productById.get(line.productId);
        if (!product) throw new Error('QUEUED_ORDER_PRODUCT_UNKNOWN');
        return {
          id: queuedLineRef(index),
          product,
          quantity: line.quantity,
          deliveredQuantity: '0',
          remainingQuantity: line.quantity,
          unitPrice: line.unitPrice,
        };
      });
      return {
        id: ref,
        code,
        customer,
        orderDate: body.orderDate ?? entry.createdAt.slice(0, 10),
        deliveryWindow: body.deliveryWindow,
        deliverBy: body.deliverBy ?? null,
        totalQuantity: '0',
        deliveredQuantity: '0',
        remainingQuantity: '0',
        status: 'active',
        deliveryStatus: 'pending',
        createdAt: entry.createdAt,
        note: body.note ?? null,
        version: 0,
        items,
        deliveries: [],
        voidedAt: null,
        voidReason: null,
        voidedBy: null,
        updatedAt: entry.createdAt,
      } as unknown as Order;
    },
  });
}
