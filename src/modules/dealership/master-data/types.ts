/** Shapes of the master-data API (docs/API.md §9). Money is always a string. */
export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export type ActiveFilter = 'true' | 'false' | 'all';

export interface Unit {
  key: string;
  nameEn: string;
  nameBn: string;
  /** Decimal places allowed in quantities (bag: 0 = whole numbers). */
  decimals: number;
}

export interface UnitsResponse {
  defaultUnitKey: string;
  items: Unit[];
}

export interface Category {
  id: string;
  nameEn: string;
  nameBn: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/** A customer area (business-scoped master data, like Category). `sortOrder` groups the list. */
export interface Area {
  id: string;
  nameEn: string;
  nameBn: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/** The slim area object embedded in a customer response (null when the customer has no area). */
export interface AreaRef {
  id: string;
  nameEn: string;
  nameBn: string;
  sortOrder: number;
}

export interface Product {
  id: string;
  code: string;
  category: { id: string; nameEn: string; nameBn: string };
  nameEn: string;
  nameBn: string;
  unitKey: string;
  /**
   * Read-only: price and time of the last valid purchase (set by purchases, never by hand).
   * Both null until the first purchase; both absent (not null) without `product.cost.view`.
   */
  lastPurchasePrice?: string | null;
  lastPurchasedAt?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  code: string;
  nameEn: string;
  nameBn: string | null;
  phone: string;
  address: string | null;
  /** The customer's area, or null. Set by `areaId`; grouped by `area.sortOrder` in the list. */
  area: AreaRef | null;
  /** The three below are absent without `customer.due.view`. Negative = advance. */
  openingBalance?: string;
  currentBalance?: string;
  /** null = no limit. */
  creditLimit?: string | null;
  /** Bags still to deliver on active orders; everyone with `customer.view` sees it (§11). */
  pendingDeliveryQuantity?: string;
  /** Both absent without `customer.due.view`. */
  deliveredAmount?: string;
  collectedAmount?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Supplier {
  id: string;
  code: string;
  nameEn: string;
  nameBn: string;
  phone: string | null;
  address: string | null;
  isPrincipal: boolean;
  /** Absent without `supplier.due.view`. Negative = advance (the supplier owes us). */
  openingBalance?: string;
  currentBalance?: string;
  purchasedAmount?: string;
  paidAmount?: string;
  /**
   * `null` = no limit. Buying on credit stops when the current due would go over this (API
   * returns 409 `SUPPLIER_DUE_TOO_LARGE`, not even the owner may push past it); paying in full
   * is always allowed. Absent without `supplier.due.view`.
   */
  creditLimit?: string | null;
  /**
   * `creditLimit − currentBalance`: how much more the business may still owe on this tab
   * before it reaches the limit. `null` when there is no limit; negative when the due is
   * already over the limit (a historical state the limit cannot create afresh).
   */
  availableCredit?: string | null;
  /**
   * Share of the limit the current due takes, as a string like `"35.4"` (one decimal).
   * `null` when there is no limit or the limit is zero; `"0.0"` when the business owes
   * nothing or sits on an advance; may be over `100` when the due is already over the limit.
   */
  creditUsagePercent?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/** `GET suppliers/summary` (`supplier.due.view`): every supplier together, inactive ones too. */
export interface SupplierSummary {
  supplierCount: number;
  /** What we owe, over the suppliers we owe; never reduced by another supplier's advance. */
  due: string;
  dueCount: number;
  /** What we paid ahead, as a positive figure. */
  advance: string;
  advanceCount: number;
  openingBalance: string;
  purchasedAmount: string;
  paidAmount: string;
}

export const SUPPLIER_LEDGER_KINDS = [
  'purchase',
  'purchase_edit',
  'purchase_void',
  'payment',
  'payment_edit',
  'payment_void',
] as const;
export type SupplierLedgerKind = (typeof SUPPLIER_LEDGER_KINDS)[number];

export interface SupplierLedgerEntry {
  id: string;
  kind: SupplierLedgerKind;
  /** Signed: positive means we owe the supplier more. */
  amount: string;
  entryDate: string;
  source: { type: 'purchase' | 'supplier_payment'; id: string; code: string };
  reason: string | null;
  createdBy: { id: string; name: string };
  createdAt: string;
}

export interface SupplierLedgerSummary {
  id: string;
  code: string;
  nameEn: string;
  nameBn?: string | null;
  openingBalance: string;
  purchasedAmount: string;
  paidAmount: string;
  currentBalance: string;
  creditLimit: string | null;
}

export interface SupplierLedgerPage {
  supplier: SupplierLedgerSummary;
  items: SupplierLedgerEntry[];
  page: number;
  pageSize: number;
  total: number;
}

/** How the customer list is ordered. `area` (default) groups by area order, newest within each. */
export type CustomerSort = 'area' | 'newest' | 'name';

/** How the supplier list is ordered. `balance` (newest 2026-12-26) lines up biggest due first. */
export type SupplierSort = 'newest' | 'name' | 'balance';

/** Supplier list only: filter by the sign of the current balance. */
export type SupplierHasDue = 'true' | 'false' | 'all';

export interface ListParams {
  search?: string;
  active?: ActiveFilter;
  page?: number;
  categoryId?: string;
  /** Customer list only: show just this area's customers. */
  areaId?: string;
  /** Customer list, or a supplier list with `?sort=balance`. */
  sort?: CustomerSort | SupplierSort;
  /** Supplier list only (newest 2026-12-26). */
  hasDue?: SupplierHasDue;
}

/** Field limits copied from jesan-api DTOs (master-data/dto/requests.ts). */
export const LIMITS = {
  name: 120,
  phone: 20,
  address: 255,
  area: 80,
  search: 100,
  reasonMin: 3,
  reasonMax: 500,
  sortOrderMax: 10000,
} as const;
