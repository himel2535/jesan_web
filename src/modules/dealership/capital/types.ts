/**
 * Shapes of `/b/:slug/{capital,fund-transfers,fund}` (docs/API.md §১৪-গ). Money is always a
 * string; nothing here is computed in the browser. Every endpoint is owner-only
 * (`capital.view` / `capital.manage`).
 */
import type { NamedRef } from '../purchases/types';

export type { NamedRef };

export type DocumentStatus = 'active' | 'void';

export type CapitalKind = 'investment' | 'withdrawal';
export const CAPITAL_KINDS: readonly CapitalKind[] = ['investment', 'withdrawal'];

export type TransferKind = 'loan' | 'repayment' | 'capital';
export const TRANSFER_KINDS: readonly TransferKind[] = ['loan', 'repayment', 'capital'];

export type TransferSide = 'out' | 'in';

/** A business as the API names it in a transfer or the inter-business account. */
export interface BusinessRef {
  slug: string;
  nameEn: string;
  nameBn: string;
}

// ---- Capital entries ----

export interface CapitalEntry {
  id: string;
  code: string;
  kind: CapitalKind;
  entryDate: string;
  /** A key of the business's own method lists, never a fixed name in code. */
  method: string;
  amount: string;
  reference: string | null;
  note: string | null;
  status: DocumentStatus;
  version: number;
  createdBy: NamedRef;
  createdAt: string;
  voidedAt: string | null;
  voidReason: string | null;
  voidedBy: NamedRef | null;
}

export interface CapitalFilters {
  kind?: CapitalKind;
  status?: DocumentStatus;
  from?: string;
  to?: string;
  page: number;
}

export interface CapitalInput {
  kind: CapitalKind;
  method: string;
  amount: string;
  entryDate?: string;
  reference?: string;
  note?: string;
}

// ---- Transfers between businesses ----

export interface FundTransfer {
  id: string;
  code: string;
  /** Both rows of one transfer share it; voiding either side voids both. */
  pairId: string;
  /** out: this business sent the money. in: it received it. */
  side: TransferSide;
  counterpart: BusinessRef;
  kind: TransferKind;
  entryDate: string;
  method: string;
  amount: string;
  note: string | null;
  status: DocumentStatus;
  version: number;
  createdBy: NamedRef;
  createdAt: string;
  voidedAt: string | null;
  voidReason: string | null;
  voidedBy: NamedRef | null;
}

export interface TransferFilters {
  kind?: TransferKind;
  side?: TransferSide;
  status?: DocumentStatus;
  from?: string;
  to?: string;
  page: number;
}

export interface TransferInput {
  toBusinessSlug: string;
  kind: TransferKind;
  method: string;
  amount: string;
  entryDate?: string;
  note?: string;
}

// ---- Fund position, inter-business account and fund control ----

export type FundControl = 'off' | 'block';

export interface FundMethodNet {
  /** `unassigned` for money that carries no method of its own. */
  method: string;
  in: string;
  out: string;
  net: string;
}

export interface ProfitCheck {
  netProfit: string;
  manualNet: string;
  customerOpeningBalances: string;
  supplierOpeningBalances: string;
  openingMonthsCreditSales: string;
  expectedRetained: string;
  retained: string;
  /** retained − expectedRetained; zero when every figure agrees. */
  difference: string;
  balanced: boolean;
}

export interface FundPosition {
  asOf: string;
  fundControl: FundControl;
  fund: { total: string; ledgerNet: string; openingMonthsNet: string; byMethod: FundMethodNet[] };
  capital: {
    invested: string;
    withdrawn: string;
    transferredIn: string;
    transferredOut: string;
    net: string;
  };
  stock: { value: string; uncostedQuantity: string; costComplete: boolean };
  assets: {
    fund: string;
    stock: string;
    customerReceivable: string;
    supplierAdvance: string;
    interBusinessReceivable: string;
    total: string;
  };
  liabilities: {
    supplierPayable: string;
    customerAdvance: string;
    interBusinessPayable: string;
    total: string;
  };
  netWorth: string;
  /** What the business earned and kept; negative means a loss. */
  retained: string;
  /** The fund less what is owed to suppliers. */
  safeToMove: string;
  /** `null` when the check was not asked for. */
  profitCheck: ProfitCheck | null;
}

export interface InterBusinessLine {
  counterpart: BusinessRef;
  lent: string;
  repaidToUs: string;
  borrowed: string;
  repaidByUs: string;
  /** Positive: they owe this business. Negative: this business owes them. */
  net: string;
}

export interface InterBusiness {
  items: InterBusinessLine[];
  receivable: string;
  payable: string;
}

export interface FundSettings {
  fundControl: FundControl;
  /** What the business holds now, so the owner sees it when switching the control on. */
  fundBalance: string;
}

/** Field limits copied from the jesan-api DTOs (docs/API.md §১৪-গ). */
export const CAPITAL_LIMITS = {
  reference: 64,
  note: 500,
  method: 16,
} as const;
