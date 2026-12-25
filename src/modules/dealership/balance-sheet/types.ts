import type { AccountRef } from '../bank-accounts/types';
import type { LedgerEntryType } from '../accounts/types';

/** `GET balance-sheet` and `GET loans` (docs/API.md §১৪-চ). Money is always a string. */
export interface AssetLines {
  cash: string;
  bankMobile: string;
  stock: string;
  customerReceivable: string;
  supplierAdvance: string;
  interBusinessReceivable: string;
  total: string;
}

export interface LiabilityLines {
  supplierPayable: string;
  customerAdvance: string;
  interBusinessPayable: string;
  bankLoan: string;
  /** Drawn on the CC/OD limits of bank accounts. */
  bankOverdraft: string;
  total: string;
}

export interface EquityLines {
  capital: string;
  retained: string;
  total: string;
}

export interface BalanceLines {
  assets: AssetLines;
  liabilities: LiabilityLines;
  equity: EquityLines;
  liabilitiesAndEquity: string;
}

export interface BalanceSnapshot extends BalanceLines {
  date: string;
  check: { expectedRetained: string; difference: string; balanced: boolean };
  costComplete: boolean;
}

export interface BalanceSheet {
  current: BalanceSnapshot;
  previous: BalanceSnapshot | null;
  /** current − previous, from the API. */
  change: BalanceLines | null;
}

export type TransactionList = 'in' | 'out' | 'sales' | 'purchases';

export const TRANSACTION_KINDS = [
  'all',
  'sales',
  'purchases',
  'collections',
  'expenses',
  'commission',
  'supplier_payments',
  'loans',
  'capital',
] as const;
export type TransactionKind = (typeof TRANSACTION_KINDS)[number];

export interface Transaction {
  id: string;
  date: string;
  type: LedgerEntryType | 'sale';
  party: string | null;
  reference: string | null;
  amount: string;
}

export interface TransactionPage {
  from: string;
  to: string;
  items: Transaction[];
  page: number;
  pageSize: number;
  total: number;
  totalAmount: string;
}

/** `GET balance-sheet/totals`: what was delivered and bought in a period. */
export interface BalanceTotals {
  from: string;
  to: string;
  salesAmount: string;
  purchasesAmount: string;
}

export interface Loan {
  id: string;
  code: string;
  lenderName: string;
  entryDate: string;
  method: string;
  account: AccountRef | null;
  amount: string;
  repaid: string;
  outstanding: string;
  interestPaid: string;
  note: string | null;
  status: 'active' | 'void';
}

export interface LoanRepayment {
  id: string;
  code: string;
  entryDate: string;
  method: string;
  account: AccountRef | null;
  principal: string;
  interest: string;
  note: string | null;
  status: 'active' | 'void';
}

export interface LoanDetail extends Loan {
  repayments: LoanRepayment[];
}

export interface LoanPage {
  items: Loan[];
  page: number;
  pageSize: number;
  total: number;
  totalOutstanding: string;
}

export interface LoanInput {
  lenderName: string;
  method: string;
  accountId?: string;
  amount: string;
  entryDate: string;
  note?: string;
}

export interface RepaymentInput {
  method: string;
  accountId?: string;
  principal: string;
  interest?: string;
  entryDate: string;
  note?: string;
}

export const LOAN_LIMITS = { lenderName: 120, note: 500 } as const;
