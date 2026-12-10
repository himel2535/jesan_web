/** Shapes of the opening-balances API (docs/API.md §১৪-খ). Money and quantity are strings. */
export interface OpeningBalance {
  id: string;
  fiscalYear: number;
  /** Calendar month 1-12; 7-12 are of the fiscal year, 1-6 of the year after. */
  month: number;
  /** Absent without `product.cost.view`. */
  purchaseAmount?: string;
  purchaseQuantity: string;
  salesAmount: string;
  salesQuantity: string;
  /** Absent without `commission.view` (owner-only). */
  commissionAmount?: string;
  expenseAmount: string;
  /**
   * Absent without `customer.due.view`. Month-end total owed by customers: a snapshot, never
   * summed. Server-computed (previous typed month's due + this month's sales − collection),
   * never sent in a request body.
   */
  dueAmount?: string;
  /** Cash collected from customers in the month. */
  collectionAmount: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface OpeningBalanceFilters {
  fiscalYear: number;
  page?: number;
}

/**
 * POST body: fiscalYear and month are required; the seven amount/quantity fields are optional.
 * `dueAmount` is never sent here: the server computes it.
 */
export interface OpeningBalanceInput {
  fiscalYear: number;
  month: number;
  purchaseAmount?: string;
  purchaseQuantity?: string;
  salesAmount?: string;
  salesQuantity?: string;
  commissionAmount?: string;
  expenseAmount?: string;
  collectionAmount?: string;
}

/**
 * PATCH body: only the seven fields can change, fiscalYear/month never can; reason is mandatory.
 * `dueAmount` is never sent here either: the server recomputes it from salesAmount/collectionAmount.
 */
export interface OpeningBalancePatch {
  purchaseAmount?: string;
  purchaseQuantity?: string;
  salesAmount?: string;
  salesQuantity?: string;
  commissionAmount?: string;
  expenseAmount?: string;
  collectionAmount?: string;
  reason: string;
}
