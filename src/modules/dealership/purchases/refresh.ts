import { ACCOUNT_MONEY } from '../bank-accounts/keys';

/**
 * A purchase changes stock and the products' last purchase price: refresh exactly those.
 * Kept in its own module (not `'use client'`) so the manifest gives an approved change request the
 * same list as a change made directly.
 */
export const PURCHASE_REFRESH = [
  'purchases',
  'purchasesSummary',
  'stock',
  'products',
  'suppliers',
  'supplierLedger',
  'reportsPurchases',
  'reportsCombined',
  'dashboardKpis',
  'dashboardFinance',
  'dashboardMonthly',
  ...ACCOUNT_MONEY,
] as const;

export const PURCHASE_RETURN_REFRESH = [
  'purchaseReturns',
  'purchases',
  'stock',
  'suppliers',
  'supplierLedger',
  'fundPosition',
  'dashboardKpis',
  'dashboardFinance',
  'dashboardMonthly',
] as const;
