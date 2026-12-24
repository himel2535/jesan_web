import { ACCOUNT_MONEY } from '../bank-accounts/keys';

/**
 * What each change touches (docs/API.md §11), so a mutation invalidates exactly these keys:
 * - an order holds prices, so correcting one re-prices delivered lines → deliveries, balances
 * - a delivery moves stock and the ledger
 * - a collection only moves the balance and the ledger
 * - the collections list shows what each customer owes now, so whatever moves a balance refreshes it
 *
 * Kept in its own module (not `'use client'`) so the manifest gives an approved change request the
 * same list as a change made directly.
 */
/** The dashboard figures a delivery, collection or purchase moves (sales, collection, finance, charts). */
const DASHBOARD_MONEY = ['dashboardKpis', 'dashboardFinance', 'dashboardMonthly'] as const;

export const ORDER_CREATE_REFRESH = ['orders', 'salesSummary', 'customers'] as const;
export const ORDER_REFRESH = [
  'orders',
  'salesSummary',
  'deliveries',
  'customers',
  'collections',
  'ledger',
  'accountsSummary',
  'reportsSales',
] as const;
export const DELIVERY_REFRESH = [
  'deliveries',
  'orders',
  'salesSummary',
  'stock',
  'customers',
  'collections',
  'ledger',
  'accountsSummary',
  'reportsSales',
  'reportsCombined',
  ...DASHBOARD_MONEY,
] as const;
export const COLLECTION_REFRESH = [
  'collections',
  'collectionsSummary',
  'reportsCollections',
  'customers',
  'ledger',
  'accountsSummary',
  'accountsLedger',
  'reportsCombined',
  ...DASHBOARD_MONEY,
  'dashboardCashbook',
  ...ACCOUNT_MONEY,
] as const;
/** A customer's name and typed balance show on every collection row of theirs. */
export const CUSTOMER_REFRESH = ['customers', 'collections'] as const;
