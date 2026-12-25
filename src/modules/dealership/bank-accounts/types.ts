import type { Page } from '../master-data/types';
import type { LedgerItem } from '../accounts/types';

/** The account a payment went through, as every money record carries it (docs/API.md §১৪-ঙ). */
export interface AccountRef {
  id: string;
  /** bank (also takes cheques), or a mobile method key such as bkash. */
  channel: string;
  bankName: string | null;
  accountName: string;
  numberLast4: string;
}

export const ACCOUNT_TYPES = ['current', 'savings', 'snd', 'cc', 'od', 'other'] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export interface PaymentAccount extends AccountRef {
  /** Only with `payment.account.manage`. */
  accountNumber?: string;
  branchName: string | null;
  /** Null on a mobile account, and on a bank account opened before types (2026-12-25). */
  accountType: AccountType | null;
  /** CC/OD limit: how far below zero it may go. Only with `payment.account.manage`. */
  overdraftLimit?: string | null;
  note: string | null;
  isActive: boolean;
  version: number;
  createdAt: string;
}

export interface PaymentAccountList {
  items: PaymentAccount[];
  channels: string[];
}

export interface AccountBalance extends AccountRef {
  branchName: string | null;
  accountType: AccountType | null;
  isActive: boolean;
  balance: string;
  overdraftLimit: string | null;
  /** Balance + limit: what can still be paid out. Null without a limit. */
  available: string | null;
}

export interface PocketBalance {
  method: string;
  balance: string;
  /** The method has accounts, but this money is in none of them yet. */
  unassigned: boolean;
}

export interface AccountBalances {
  accounts: AccountBalance[];
  others: PocketBalance[];
  total: string;
}

export interface AccountStatement extends Page<LedgerItem> {
  /** As it is now, whatever the period. */
  account: AccountBalance;
  from: string;
  to: string;
  openingBalance: string;
  totalIn: string;
  totalOut: string;
  closingBalance: string;
}

export interface PaymentAccountInput {
  channel: string;
  bankName?: string;
  branchName?: string;
  accountNumber: string;
  accountName: string;
  accountType?: AccountType;
  overdraftLimit?: string | null;
  note?: string;
}

export type PaymentAccountPatch = Partial<Omit<PaymentAccountInput, 'channel'>> & {
  isActive?: boolean;
  reason?: string;
};

export const ACCOUNT_LIMITS = {
  bankName: 100,
  branchName: 100,
  accountNumber: 40,
  accountName: 100,
  note: 500,
} as const;
