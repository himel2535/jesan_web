import type { OpeningBalance } from './types';

/** Owner sees every field (`product.cost.view` + `commission.view`). */
export const FULL_ROW: OpeningBalance = {
  id: 'ob-1',
  fiscalYear: 2024,
  month: 7,
  purchaseAmount: '125000.00',
  purchaseQuantity: '500',
  salesAmount: '140000.00',
  salesQuantity: '480',
  commissionAmount: '3500.00',
  expenseAmount: '9000.00',
  dueAmount: '22000.00',
  collectionAmount: '118000.00',
  version: 1,
  createdAt: '2026-11-30T10:00:00.000Z',
  updatedAt: '2026-11-30T10:00:00.000Z',
};

/** Without `product.cost.view` / `commission.view` / `customer.due.view`: those fields are absent, not null. */
export const RESTRICTED_ROW: Omit<
  OpeningBalance,
  'purchaseAmount' | 'commissionAmount' | 'dueAmount'
> = {
  id: 'ob-1',
  fiscalYear: 2024,
  month: 7,
  purchaseQuantity: '500',
  salesAmount: '140000.00',
  salesQuantity: '480',
  expenseAmount: '9000.00',
  collectionAmount: '118000.00',
  version: 1,
  createdAt: '2026-11-30T10:00:00.000Z',
  updatedAt: '2026-11-30T10:00:00.000Z',
};

export const PAGE_FULL = { items: [FULL_ROW], page: 1, pageSize: 10, total: 1 };
export const PAGE_RESTRICTED = { items: [RESTRICTED_ROW], page: 1, pageSize: 10, total: 1 };
