import type { AccountRef } from '../bank-accounts/types';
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

// ---- Investors ----

export interface InvestorRef {
  id: string;
  code: string;
  name: string;
}

export type InvestorType = 'person' | 'business';

/**
 * One row of the investor list. A `person` is recorded by the owner; a `business` is another of
 * the owner's businesses that sent money here, read from the transfers (it has no id of its own).
 * Every figure is jesan-api's and counts active entries only; nothing is computed in the browser.
 */
export interface Investor {
  type: InvestorType;
  id: string | null;
  code: string | null;
  name: string;
  business: BusinessRef | null;
  phone: string | null;
  address: string | null;
  note: string | null;
  isActive: boolean;
  version: number | null;
  timesInvested: number;
  totalInvested: string;
  timesWithdrawn: number;
  totalWithdrawn: string;
  net: string;
  /** A business row only: the part of `net` that is capital and the part that is a loan. */
  capitalNet: string | null;
  loanNet: string | null;
  lastEntryDate: string | null;
  createdAt: string | null;
}

export interface InvestorSummary {
  investorCount: number;
  businessCount: number;
  totalInvested: string;
  totalWithdrawn: string;
  net: string;
  capitalNet: string;
  loanNet: string;
}

export interface InvestorPage {
  items: Investor[];
  summary: InvestorSummary;
  page: number;
  pageSize: number;
  total: number;
}

export type InvestorActive = 'true' | 'false' | 'all';

export interface InvestorFilters {
  /** By name in a form's list; the page shows the last one added first. */
  sort?: 'name';
  search?: string;
  active: InvestorActive;
  page: number;
}

export interface InvestorInput {
  name: string;
  phone?: string;
  address?: string;
  note?: string;
}

/** Only the changed fields; `null` clears an optional one. `reason` goes with `isActive`. */
export interface InvestorPatch {
  name?: string;
  phone?: string | null;
  address?: string | null;
  note?: string | null;
  isActive?: boolean;
  reason?: string;
}

// ---- Capital entries ----

export interface CapitalEntry {
  id: string;
  code: string;
  kind: CapitalKind;
  /** Who put the money in or took it out. */
  investor: InvestorRef;
  entryDate: string;
  /** A key of the business's own method lists, never a fixed name in code. */
  method: string;
  account?: AccountRef | null;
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
  investorId?: string;
  from?: string;
  to?: string;
  page: number;
}

export interface CapitalInput {
  investorId: string;
  kind: CapitalKind;
  method: string;
  accountId?: string;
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
  account?: AccountRef | null;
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
  /** Only transfers with this other business (its slug). */
  counterpart?: string;
  from?: string;
  to?: string;
  page: number;
}

export interface TransferInput {
  toBusinessSlug: string;
  kind: TransferKind;
  method: string;
  accountId?: string;
  toAccountId?: string;
  amount: string;
  entryDate?: string;
  note?: string;
}

// ---- Moves between the business's own methods (cash, bank, ...) ----

export interface MethodTransfer {
  id: string;
  code: string;
  entryDate: string;
  fromMethod: string;
  toMethod: string;
  fromAccount?: AccountRef | null;
  toAccount?: AccountRef | null;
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

export interface MethodTransferFilters {
  status?: DocumentStatus;
  from?: string;
  to?: string;
  page: number;
}

export interface MethodTransferInput {
  fromMethod: string;
  toMethod: string;
  fromAccountId?: string;
  toAccountId?: string;
  amount: string;
  entryDate?: string;
  reference?: string;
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
  /**
   * What this pocket may spend now (the figure the fund check uses): its net, plus, for the first
   * cash method, money with no method of its own. `"0.00"` for `unassigned`.
   */
  available: string;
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
    /** Still owed to banks and people (the Loans page). */
    bankLoan: string;
    /** Drawn on the CC/OD limits of bank accounts. */
    bankOverdraft: string;
    total: string;
  };
  /** Null when no account on the business has a CC/OD limit. */
  bankOverdraftDetail: { limit: string; drawn: string; available: string } | null;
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

export const INVESTOR_LIMITS = { name: 120, phone: 20, address: 255, note: 500 } as const;
