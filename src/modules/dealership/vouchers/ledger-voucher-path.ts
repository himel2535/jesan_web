import type { LedgerItem } from '../accounts/types';

/** The record page each ledger reference has a printable voucher under. */
const RECORD_PATHS: Record<string, string> = {
  purchase: 'purchases',
  supplier_payment: 'supplier-payments',
  expense: 'expenses',
  commission_receipt: 'commission',
  capital_entry: 'capital/entries',
  fund_transfer: 'capital/transfers',
  method_transfer: 'capital/method-transfers',
  loan: 'balance-sheet/loans',
};

/**
 * Where a ledger row's printed evidence lives: a hand-entered row is its own voucher, a
 * collection has its money receipt, the rest print from their own record. `null` when the row
 * carries too little to find it (a loan repayment is printed from its loan's page).
 */
export function ledgerVoucherHref(slug: string, item: LedgerItem): string | null {
  const home = `/b/${encodeURIComponent(slug)}`;
  if (item.type === 'manual') return `${home}/accounts/${item.id}/voucher`;
  if (!item.referenceType || !item.referenceId) return null;
  if (item.referenceType === 'collection') {
    return `${home}/collections/${item.referenceId}/receipt`;
  }
  const path = RECORD_PATHS[item.referenceType];
  return path ? `${home}/${path}/${item.referenceId}/voucher` : null;
}
