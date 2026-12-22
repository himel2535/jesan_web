import type { AccountRef } from '../bank-accounts/types';
export type LedgerEntryType =
  | 'collection'
  | 'expense'
  | 'purchase'
  | 'commission_receipt'
  | 'manual'
  | 'supplier_payment'
  // Capital and money moved between the owner's businesses (docs/API.md §১৪-গ).
  | 'capital_in'
  | 'capital_out'
  | 'transfer_in'
  | 'transfer_out'
  // Loans from outside the owner's businesses (docs/API.md §১৪-চ).
  | 'loan_in'
  | 'loan_out'
  | 'method_transfer_in'
  | 'method_transfer_out';

export const LEDGER_ENTRY_TYPES: LedgerEntryType[] = [
  'collection',
  'expense',
  'purchase',
  'commission_receipt',
  'manual',
  'supplier_payment',
  'capital_in',
  'capital_out',
  'transfer_in',
  'transfer_out',
  'loan_in',
  'loan_out',
  'method_transfer_in',
  'method_transfer_out',
];

export type LedgerDirection = 'in' | 'out';
export type LedgerStatus = 'active' | 'void';

export interface ByTypeItem {
  /** `opening_balance`: the typed opening-balance months in the range (not a ledger entry type). */
  type: LedgerEntryType | 'opening_balance';
  in: string;
  out: string;
}

export interface AccountsSummary {
  from: string;
  to: string;
  totalIn: string;
  totalOut: string;
  net: string;
  totalDue: string;
  totalAdvance: string;
  byType: ByTypeItem[];
}

export interface LedgerItem {
  id: string;
  /** The voucher number; only hand-entered rows have one. */
  code: string | null;
  type: LedgerEntryType;
  direction: LedgerDirection;
  amount: string;
  method: string | null;
  account?: AccountRef | null;
  referenceType: string | null;
  referenceId: string | null;
  entryDate: string;
  note: string | null;
  status: LedgerStatus;
  createdBy: { id: string; name: string };
  createdAt: string;
}

export interface LedgerResponse {
  items: LedgerItem[];
  page: number;
  pageSize: number;
  total: number;
}

export interface LedgerFilters {
  from?: string;
  to?: string;
  type?: string;
  page: number;
}
