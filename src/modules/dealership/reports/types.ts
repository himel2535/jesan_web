/** Shapes of the read-only reports (docs/API.md §13, jesan-api `reports/dto/responses.ts`). */
import type { Page } from '../master-data/types';
import type { LedgerEntryType } from '../accounts/types';
import type { AccountRef } from '../bank-accounts/types';

/** A customer or supplier named on a transaction line. */
export interface PartyRef {
  id: string;
  code: string;
  nameEn: string;
  nameBn: string | null;
}

/** The product of one report line (`groupBy: 'transaction'` on sales and purchases). */
export interface ProductRef extends PartyRef {
  unitKey: string;
}

/**
 * "vs last period" (API `comparison`): the window before (`from`, `to`), its totals, and the
 * change of each in percent with one decimal ("12.5", "-3.0"), or `null` when the earlier figure
 * is zero. A gated key is absent, never null.
 */
export interface Comparison<K extends string> {
  from: string;
  to: string;
  change: Partial<Record<K, string | null>>;
}

/** `all: true` is the printed sheet: every row of the window on one page (API `?all=true`). */
export interface PrintFlag {
  all?: boolean;
}

export const SALES_GROUP_BY = ['transaction', 'date', 'customer', 'product', 'category'] as const;
export type SalesGroupBy = (typeof SALES_GROUP_BY)[number];

/**
 * `code`, `date`, `customer`, `product` and `unitPrice` come only with `groupBy: 'transaction'`:
 * one line per product of each delivery, `quantity` and `amount` that line's.
 */
/**
 * The typed opening-balance months inside the window (API `opening`): their total, which no
 * `items` row carries. Every page's `items` plus this equals the report's total. `null` when the
 * window holds no typed month; absent from older responses. Never a count: counts are records.
 */
export interface OpeningRow {
  amount: string;
  quantity?: string;
}

/** `amount` is absent without `product.cost.view`. */
export interface PurchasesOpeningRow {
  amount?: string;
  quantity: string;
}

export interface SalesReportRow {
  key: string;
  label: string;
  quantity: string;
  amount: string;
  code?: string;
  date?: string;
  customer?: PartyRef | null;
  product?: ProductRef | null;
  unitPrice?: string;
}

export interface SalesReportResponse extends Page<SalesReportRow> {
  from: string;
  to: string;
  groupBy: SalesGroupBy;
  totalQuantity: string;
  totalAmount: string;
  /** Active deliveries in the window. */
  totalCount?: number;
  comparison?: Comparison<'totalAmount' | 'totalQuantity' | 'totalCount'> & {
    totalAmount: string;
    totalQuantity: string;
    totalCount: number;
  };
  opening?: OpeningRow | null;
}

export const SALES_CUSTOMER_SORT = ['amount', 'quantity'] as const;
export type SalesCustomerSort = (typeof SALES_CUSTOMER_SORT)[number];

export interface SalesReportFilters extends PrintFlag {
  groupBy: SalesGroupBy;
  from?: string;
  to?: string;
  page: number;
  /** Only read by the API for `groupBy: 'customer'` (default `'amount'`, unchanged otherwise). */
  sort?: SalesCustomerSort;
}

export const COLLECTIONS_GROUP_BY = ['transaction', 'date', 'method'] as const;
export type CollectionsGroupBy = (typeof COLLECTIONS_GROUP_BY)[number];

/** No `label`: `date` groupBy needs `useBusinessDay()(key)`, `method` needs `useMethodLabel()(key)`. */
export interface CollectionsReportRow {
  key: string;
  count: number;
  amount: string;
  /** These four come only with `groupBy: 'transaction'`. */
  code?: string;
  date?: string;
  customer?: PartyRef | null;
  method?: string;
}

export interface CollectionsReportResponse extends Page<CollectionsReportRow> {
  from: string;
  to: string;
  groupBy: CollectionsGroupBy;
  totalAmount: string;
  /** Of the total, the vehicle fare taken at deliveries. */
  totalFreightAmount?: string;
  totalCount?: number;
  comparison?: AmountCountComparison;
  opening?: OpeningRow | null;
}

export type AmountCountComparison = Comparison<'totalAmount' | 'totalCount'> & {
  totalAmount: string;
  totalCount: number;
};

export interface CollectionsReportFilters extends PrintFlag {
  groupBy: CollectionsGroupBy;
  from?: string;
  to?: string;
  page: number;
}

export interface DuesAging {
  d0To7: string;
  d8To30: string;
  d30Plus: string;
}

export interface DuesReportRow {
  id: string;
  code: string;
  nameEn: string;
  nameBn: string | null;
  currentBalance: string;
  dueAmount: string;
  advanceAmount: string;
  aging: DuesAging;
}

export interface DuesReportResponse extends Page<DuesReportRow> {
  totalDue: string;
  totalAdvance: string;
}

export interface DuesReportFilters extends PrintFlag {
  page: number;
}

export interface StockReportRow {
  id: string;
  code: string;
  nameEn: string;
  nameBn: string;
  unitKey: string;
  currentStock: string;
  isActive: boolean;
}

export type StockReportResponse = Page<StockReportRow>;

export interface StockReportFilters extends PrintFlag {
  page: number;
}

export interface StockMovementKind {
  kind: string;
  quantity: string;
}

/** `productId`, not `id` — matches jesan-api's `StockMovementsReportRow` exactly. */
export interface StockMovementsRow {
  productId: string;
  code: string;
  nameEn: string;
  nameBn: string;
  unitKey: string;
  net: string;
  byKind: StockMovementKind[];
}

export interface StockMovementsResponse extends Page<StockMovementsRow> {
  from: string;
  to: string;
}

export interface StockMovementsFilters extends PrintFlag {
  from?: string;
  to?: string;
  page: number;
}

export const EXPENSES_REPORT_GROUP_BY = ['transaction', 'category', 'month'] as const;
export type ExpensesReportGroupBy = (typeof EXPENSES_REPORT_GROUP_BY)[number];

export interface ExpensesReportRow {
  key: string;
  label: string;
  count: number;
  amount: string;
  /** These four come only with `groupBy: 'transaction'`. */
  code?: string;
  date?: string;
  method?: string;
  note?: string | null;
}

/** Paged (`page`, `pageSize`, `total`) only with `groupBy: 'transaction'`. */
export interface ExpensesReportResponse {
  from: string;
  to: string;
  groupBy: ExpensesReportGroupBy;
  items: ExpensesReportRow[];
  totalAmount: string;
  totalCount?: number;
  comparison?: AmountCountComparison;
  page?: number;
  pageSize?: number;
  total?: number;
  /** `null` with `groupBy: 'month'`: a typed month is its own month row. */
  opening?: OpeningRow | null;
}

export interface ExpensesReportFilters extends PrintFlag {
  groupBy: ExpensesReportGroupBy;
  from?: string;
  to?: string;
  /** Only sent for `groupBy: 'transaction'`, the one paged view. */
  page?: number;
}

export const PURCHASES_REPORT_GROUP_BY = [
  'transaction',
  'date',
  'month',
  'supplier',
  'product',
] as const;
export type PurchasesReportGroupBy = (typeof PURCHASES_REPORT_GROUP_BY)[number];

/**
 * `amount` and `unitPrice` are absent without `product.cost.view` (never null). `transaction` is
 * one line per product of each purchase, with `product` and `unitPrice`.
 */
export interface PurchasesReportRow {
  key: string;
  label: string;
  count: number;
  quantity: string;
  amount?: string;
  unitPrice?: string;
  code?: string;
  date?: string;
  supplier?: PartyRef | null;
  product?: ProductRef | null;
}

export interface PurchasesReportResponse extends Page<PurchasesReportRow> {
  from: string;
  to: string;
  groupBy: PurchasesReportGroupBy;
  totalCount: number;
  totalQuantity: string;
  /** Absent without `product.cost.view`. */
  totalAmount?: string;
  comparison?: Comparison<'totalCount' | 'totalQuantity' | 'totalAmount'> & {
    totalCount: number;
    totalQuantity: string;
    totalAmount?: string;
  };
  /** `null` with `groupBy: 'month'`. */
  opening?: PurchasesOpeningRow | null;
}

export interface PurchasesReportFilters extends PrintFlag {
  groupBy: PurchasesReportGroupBy;
  from?: string;
  to?: string;
  page: number;
}

export const COMMISSION_REPORT_GROUP_BY = ['transaction', 'date', 'month'] as const;
export type CommissionReportGroupBy = (typeof COMMISSION_REPORT_GROUP_BY)[number];

export interface CommissionReportRow {
  key: string;
  count: number;
  amount: string;
  date?: string;
  note?: string | null;
}

export interface CommissionReportResponse extends Page<CommissionReportRow> {
  from: string;
  to: string;
  groupBy: CommissionReportGroupBy;
  totalAmount: string;
  totalCount?: number;
  comparison?: AmountCountComparison;
  /** `null` with `groupBy: 'month'`. */
  opening?: OpeningRow | null;
}

export interface CommissionReportFilters extends PrintFlag {
  groupBy: CommissionReportGroupBy;
  from?: string;
  to?: string;
  page: number;
}

export interface CombinedKeyAmount {
  key: string;
  label?: string;
  count: number;
  amount: string;
}

/**
 * `GET reports/combined` totals. Each optional key is absent (never null) without its permission:
 * purchase bags `purchase.view`, purchase money `product.cost.view`, commission `commission.view`,
 * due `customer.due.view`, profit `profit.view`, cash `cashbook.view`.
 */
export interface CombinedTotals {
  salesAmount: string;
  salesQuantity: string;
  deliveryCount: number;
  collectionAmount: string;
  collectionCount: number;
  collectionByMethod: CombinedKeyAmount[];
  expenseAmount: string;
  expenseCount: number;
  expenseByCategory: CombinedKeyAmount[];
  purchaseCount?: number;
  purchaseQuantity?: string;
  purchaseAmount?: string;
  commissionAmount?: string;
  commissionCount?: number;
  /** Positive customer balances at the end of `to`; advances are never netted against it. */
  dueAtEnd?: string;
  /** Advances (negative balances, as a positive figure) at the end of `to`. Same gate as due. */
  advanceAtEnd?: string;
  /**
   * Every figure of the profit calculation, so the report can print the working instead of
   * three bare numbers. `cashFlowNet` is the same money-in − money-out the Accounts page shows
   * as its net, and `bridge` is the whole difference between that and `netProfit`:
   * `netProfit − creditSales − stockBuildUp − manualNet + financingNet === cashFlowNet`.
   */
  profit?: {
    sales: string;
    cogs: string;
    grossProfit: string;
    expenses: string;
    commission: string;
    netProfit: string;
    cashFlowNet: string;
    bridge: { creditSales: string; stockBuildUp: string; manualNet: string; financingNet: string };
    costComplete: boolean;
  };
  cash?: { opening: string; in: string; out: string; closing: string };
  /** Capital, transfers, loans, method moves, supplier payments and account balances. */
  money?: CombinedMoney;
}

/** Each line only with its permission (docs/API.md). */
export interface CombinedMoney {
  capitalIn?: string;
  capitalOut?: string;
  transferIn?: string;
  transferOut?: string;
  loanTaken?: string;
  loanRepaid?: string;
  methodMoved?: string;
  supplierPaid?: string;
  accounts?: { account: AccountRef; balance: string }[];
}

/** Every supplier over the window (`supplier.due.view`). Signed balances: negative = advance. */
export interface CombinedSuppliers {
  totals: {
    dueAtStart: string;
    advanceAtStart: string;
    opening: string;
    purchased: string;
    paidAtPurchase: string;
    paidLater: string;
    /** `paidAtPurchase + paidLater`; `opening + purchased - paid = closing`. */
    paid: string;
    closing: string;
    dueAtEnd: string;
    dueCount: number;
    advanceAtEnd: string;
    advanceCount: number;
  };
  items: {
    supplier: PartyRef;
    opening: string;
    purchased: string;
    paid: string;
    closing: string;
  }[];
}

export interface CombinedMoneyRow {
  id: string;
  date: string;
  type: LedgerEntryType;
  direction: 'in' | 'out';
  method: string | null;
  account: AccountRef | null;
  amount: string;
  note: string | null;
}

/** One day (`YYYY-MM-DD`) or month (`YYYY-MM`). */
export interface CombinedRow {
  key: string;
  salesAmount: string;
  salesQuantity: string;
  collectionAmount: string;
  expenseAmount: string;
  purchaseQuantity?: string;
  purchaseAmount?: string;
  commissionAmount?: string;
}

export interface CombinedTransactions {
  deliveries: {
    id: string;
    code: string;
    date: string;
    customer: PartyRef | null;
    quantity: string;
    amount: string;
  }[];
  collections: {
    id: string;
    code: string;
    date: string;
    customer: PartyRef | null;
    method: string;
    amount: string;
  }[];
  expenses: {
    id: string;
    code: string;
    date: string;
    category: string;
    method: string;
    amount: string;
    note: string | null;
  }[];
  purchases?: {
    id: string;
    code: string;
    date: string;
    supplier: PartyRef | null;
    quantity: string;
    amount?: string;
  }[];
  commissions?: { id: string; date: string; amount: string; note: string | null }[];
  money?: CombinedMoneyRow[];
}

/** `GET reports/investment` (`capital.view`). */
export interface InvestmentReportResponse {
  from: string | null;
  to: string | null;
  totals: { invested: string; withdrawn: string; net: string };
  investors: {
    id: string;
    code: string;
    name: string;
    timesInvested: number;
    invested: string;
    timesWithdrawn: number;
    withdrawn: string;
    net: string;
  }[];
  businesses: {
    business: { slug: string; nameEn: string; nameBn: string };
    kind: 'capital' | 'loan' | 'repayment';
    side: 'in' | 'out';
    count: number;
    amount: string;
  }[];
  loans: { count: number; taken: string; repaid: string; outstanding: string };
}

/**
 * Up to 7 days: `transactions` (and day `rows` for the trend line); up to 92: one row a day;
 * longer: one row a month.
 */
export type CombinedDetail = 'transaction' | 'day' | 'month';

/** The figures `previous` and `change` carry, gated like `totals`. */
export type CombinedChangeKey =
  | 'salesAmount'
  | 'salesQuantity'
  | 'deliveryCount'
  | 'collectionAmount'
  | 'collectionCount'
  | 'expenseAmount'
  | 'expenseCount'
  | 'purchaseCount'
  | 'purchaseQuantity'
  | 'purchaseAmount'
  | 'commissionAmount'
  | 'commissionCount';

export interface CombinedReportResponse {
  from: string;
  to: string;
  detail: CombinedDetail;
  totals: CombinedTotals;
  /** The window before, with its totals (same gates). */
  previous?: { from: string; to: string } & Partial<Record<CombinedChangeKey, string | number>>;
  change?: Partial<Record<CombinedChangeKey, string | null>>;
  /** Absent without `supplier.due.view`. */
  suppliers?: CombinedSuppliers;
  rows?: CombinedRow[];
  /**
   * The typed opening-balance months inside the window, as one row (`key: 'opening'`), with
   * `day`/`transaction` detail; `null` otherwise. `rows` + this = `totals`.
   */
  openingRow?: CombinedRow | null;
  transactions?: CombinedTransactions;
}

export interface DailySummaryStat {
  count: number;
  amount: string;
}

export interface DailySummaryCash {
  openingBalance: string;
  closingBalance: string;
  net: string;
}

/** `cash` is absent (not just empty) without `cashbook.view` — the API omits it server-side. */
export interface DailySummaryResponse {
  date: string;
  orders: DailySummaryStat;
  deliveries: DailySummaryStat;
  collections: DailySummaryStat;
  expenses: DailySummaryStat;
  cash?: DailySummaryCash;
}

/** One month of `GET reports/fiscal-year` (docs/API.md §১৪-খ). Gated keys are absent, never null. */
export interface FiscalYearMonth {
  period: number;
  fiscalYear: number;
  /** Calendar month 1-12; 7-12 are of the fiscal year, 1-6 of the year after. */
  month: number;
  /** `opening` (typed), `live` (software), `missing` (gap in the typed months), `future`. */
  source: 'opening' | 'live' | 'missing' | 'future';
  /** Absent without `product.cost.view`. */
  purchaseAmount?: string;
  /** Absent without `purchase.view`. */
  purchaseQuantity?: string;
  salesAmount: string;
  salesQuantity: string;
  collectionAmount: string;
  expenseAmount: string;
  /** Absent without `commission.view` (owner-only). */
  commissionAmount?: string;
  /** Absent without `customer.due.view`; `null` for a month with no known due. A snapshot. */
  dueAtEnd?: string | null;
  /** Advances at the month's end, kept apart from `dueAtEnd`; `null` for typed/missing months. */
  advanceAtEnd?: string | null;
  /** Absent without `customer.due.view`; `"0.00"` when the books add up, else the gap. */
  dueCheck?: string | null;
}

export interface FiscalYearTotals {
  purchaseAmount?: string;
  purchaseQuantity?: string;
  salesAmount: string;
  salesQuantity: string;
  collectionAmount: string;
  expenseAmount: string;
  commissionAmount?: string;
  dueAtEnd?: string | null;
  advanceAtEnd?: string | null;
}

/** The hand-over check: the last typed month's due against the software's customer balances. */
export interface FiscalYearGoLive {
  fiscalYear: number;
  month: number;
  typedDue: string;
  softwareDue: string;
  /** Advances at that month's end, apart from `softwareDue`; absent from older responses. */
  softwareAdvance?: string;
  difference: string;
}

export interface FiscalYearReportResponse {
  fiscalYear: number;
  from: string;
  to: string;
  months: FiscalYearMonth[];
  totals: FiscalYearTotals;
  /** Absent without `customer.due.view`; `null` when nothing was typed. */
  goLiveCheck?: FiscalYearGoLive | null;
  /** The fiscal year before (no due: a snapshot); gated keys absent. */
  previousTotals?: Omit<FiscalYearTotals, 'dueAtEnd' | 'advanceAtEnd'> & {
    fiscalYear: number;
    from: string;
    to: string;
  };
  change?: Partial<
    Record<Exclude<keyof FiscalYearTotals, 'dueAtEnd' | 'advanceAtEnd'>, string | null>
  >;
}
