import type { AccountRef } from '../bank-accounts/types';
/**
 * Shapes of `/b/:slug/{expense-categories,expense-methods,expenses,cash-book}` (docs/API.md §13).
 * Money is always a string; nothing here is computed in the browser.
 */
import type { NamedRef } from '../purchases/types';

export type { NamedRef };

export type DocumentStatus = 'active' | 'void';

export interface ExpenseCategory {
  id: string;
  nameEn: string;
  nameBn: string;
  sortOrder: number;
  isActive: boolean;
  /** A kind its own module records (salary): it cannot be chosen here or turned off. */
  isSystem: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export type ExpenseCategoryInput = { nameEn?: string; nameBn?: string; sortOrder?: number };
export type ExpenseCategoryPatch = ExpenseCategoryInput & { isActive?: boolean; reason?: string };

export interface ExpenseCategoryRef {
  id: string;
  nameEn: string;
  nameBn: string;
}

export interface Expense {
  id: string;
  code: string;
  expenseDate: string;
  category: ExpenseCategoryRef;
  /** A key of the business's own list (`GET expense-methods`), never a fixed name in code. */
  method: string;
  account?: AccountRef | null;
  amount: string;
  note: string | null;
  proofNote: string | null;
  status: DocumentStatus;
  version: number;
  createdBy: NamedRef;
  createdAt: string;
  voidedAt: string | null;
  voidReason: string | null;
  voidedBy: NamedRef | null;
  updatedAt: string;
}

export interface ExpenseFilters {
  from?: string;
  to?: string;
  categoryId?: string;
  method?: string;
  status?: DocumentStatus;
  page: number;
}

export interface ExpenseInput {
  expenseDate?: string;
  categoryId: string;
  method: string;
  accountId?: string;
  amount: string;
  note?: string;
  proofNote?: string;
}

export interface ExpensePatch {
  expenseDate?: string;
  categoryId?: string;
  method?: string;
  accountId?: string;
  amount?: string;
  note?: string;
  proofNote?: string;
  reason?: string;
}

// ---- Cash book ----

export interface CashBookMethodRow {
  method: string;
  /** True when this method moves physical cash (business setting: `cashMethodKeys`). */
  isCash: boolean;
  in: string;
  out: string;
  net: string;
}

export interface CashBookTotals {
  collections: string;
  /** Commission received from the principal supplier: money in, with no method of its own. */
  commission: string;
  expenses: string;
  purchases: string;
  /** Paid to the supplier against earlier purchases (none while purchases are paid in full). */
  supplierPayments: string;
  /** Entered by hand on the Accounts page. */
  manualIn: string;
  manualOut: string;
  /** The owner's capital put in / taken out, and money received from / sent to other businesses. */
  capitalIn: string;
  loanIn: string;
  loanOut: string;
  capitalOut: string;
  transferIn: string;
  transferOut: string;
  in: string;
  out: string;
  net: string;
  /** Only the part whose method is one of the business's cash methods. */
  cashIn: string;
  cashOut: string;
  cashNet: string;
}

export interface CashBookDay {
  date: string;
  opening: string;
  collections: string;
  commission: string;
  expenses: string;
  purchases: string;
  /** Anything else that moved money that day: manual entries and supplier payments. */
  otherIn: string;
  otherOut: string;
  /** collections + commission + otherIn, and expenses + purchases + otherOut. */
  in: string;
  out: string;
  closing: string;
}

export interface CashBookResponse {
  from: string;
  to: string;
  openingBalance: string;
  closingBalance: string;
  totals: CashBookTotals;
  byMethod: CashBookMethodRow[];
  /** The accounts money moved through in the range. */
  byAccount?: { account: AccountRef; in: string; out: string; net: string }[];
  /**
   * The typed opening-balance months inside the range: in the totals but on no day (no day or
   * method is known). Every page's `days` plus this = `totals.in`/`totals.out`. `null` when none.
   */
  openingFlows?: { in: string; out: string; net: string } | null;
  /** Only the days something happened, oldest first; paginated 10 per page. */
  days: CashBookDay[];
  page: number;
  pageSize: number;
  total: number;
}

export interface CashBookFilters {
  from?: string;
  to?: string;
  page: number;
}

export interface CashBookEntryDetails {
  partyNameEn?: string;
  partyNameBn?: string | null;
  sourceCode?: string;
  reference?: string | null;
  isFreight?: boolean;
  orderCode?: string | null;
  categoryNameEn?: string;
  categoryNameBn?: string;
  proofNote?: string | null;
  /** This expense is a salary payment; `partyNameEn` is the employee it was paid to. */
  isSalary?: boolean;
  supplierReference?: string | null;
  purchaseCode?: string | null;
  fromMethod?: string;
  toMethod?: string;
  fromAccount?: AccountRef | null;
  toAccount?: AccountRef | null;
}

export interface CashBookDayEntry {
  id: string;
  code: string | null;
  type: string;
  direction: string;
  amount: string;
  method: string | null;
  account?: AccountRef | null;
  referenceType: string | null;
  referenceId: string | null;
  entryDate: string;
  note: string | null;
  status: string;
  createdBy: { id: string; name: string };
  createdAt: string;
  details: CashBookEntryDetails | null;
}

export interface CashBookDayDetailResponse {
  date: string;
  openingBalance: string;
  closingBalance: string;
  totals: {
    in: string;
    out: string;
    net: string;
    methodTransferred: string;
  };
  entriesIn: CashBookDayEntry[];
  entriesOut: CashBookDayEntry[];
  internalTransfers: CashBookDayEntry[];
}

/** Field limits copied from the jesan-api DTOs (docs/API.md §13). */
export const EXPENSE_LIMITS = {
  nameEn: 80,
  nameBn: 80,
  note: 500,
  proofNote: 200,
  method: 16,
} as const;
