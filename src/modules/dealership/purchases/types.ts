import type { AccountRef } from '../bank-accounts/types';
/** Shapes of `/b/:slug/purchases` (docs/API.md §10). Money and quantities are strings. */

export interface NamedRef {
  id: string;
  name: string;
}

export interface SupplierRef {
  id: string;
  code: string;
  nameEn: string;
  nameBn: string;
}

export type PurchaseStatus = 'active' | 'void';

export interface PurchaseSummary {
  id: string;
  code: string;
  /** YYYY-MM-DD in the business time zone. */
  purchaseDate: string;
  supplier: SupplierRef;
  paymentMethod: string;
  paymentAccount?: AccountRef | null;
  /** Absent without `product.cost.view`. */
  paidAmount?: string;
  itemCount: number;
  totalQuantity: string;
  /** Absent without `product.cost.view`. */
  totalAmount?: string;
  status: PurchaseStatus;
  supplierReference: string | null;
  createdBy: NamedRef;
  createdAt: string;
}

export interface PurchaseItem {
  id: string;
  product: { id: string; code: string; nameEn: string; nameBn: string; unitKey: string };
  quantity: string;
  returnedQuantity: string;
  /** Both absent without `product.cost.view`. */
  unitPrice?: string;
  lineTotal?: string;
}

export interface Purchase extends PurchaseSummary {
  note: string | null;
  version: number;
  items: PurchaseItem[];
  voidedAt: string | null;
  voidReason: string | null;
  voidedBy: NamedRef | null;
  updatedAt: string;
}

export interface PurchaseFilters {
  from?: string;
  to?: string;
  supplierId?: string;
  productId?: string;
  status?: PurchaseStatus;
  page: number;
}

export interface PurchaseInput {
  purchaseDate?: string;
  supplierId?: string;
  note?: string;
  supplierReference?: string;
  /** Not given = fully paid (cash, as before). `"0"` = fully on credit. Anything between = partial. */
  paidAmount?: string;
  /** Not given = `"cash"`. Only used when `paidAmount` is above zero. */
  paymentMethod?: string;
  paymentAccountId?: string;
  items: { productId: string; quantity: string; unitPrice: string }[];
}

export interface PurchasePatch {
  purchaseDate?: string;
  note?: string;
  supplierReference?: string;
  paidAmount?: string;
  paymentMethod?: string;
  paymentAccountId?: string;
  items?: { id: string; quantity?: string; unitPrice?: string }[];
  reason?: string;
}

export const PURCHASE_LIMITS = { lines: 50, note: 500, supplierReference: 64 } as const;

export interface PurchaseTotals {
  totalQuantity: string;
  /** Absent without `product.cost.view`. */
  totalAmount?: string;
}

/** `GET purchases/summary/windows`: the cards of the Purchases page. */
export type PurchaseSummaryWindows = Record<
  'today' | 'thisMonth' | 'thisFiscalYear' | 'total',
  PurchaseTotals
>;

export type SupplierPaymentStatus = 'active' | 'void';

export interface SupplierPayment {
  id: string;
  code: string;
  supplier: SupplierRef;
  /** Reference only (no allocation); null when none was given. */
  purchase: { id: string; code: string } | null;
  paymentDate: string;
  /** A key of the business's own list (`GET supplier-payment-methods`), never a fixed name in code. */
  method: string;
  amount: string;
  reference: string | null;
  note: string | null;
  status: SupplierPaymentStatus;
  version: number;
  createdBy: NamedRef;
  createdAt: string;
  voidedAt: string | null;
  voidReason: string | null;
  voidedBy: NamedRef | null;
  updatedAt: string;
}

export interface SupplierPaymentFilters {
  supplierId?: string;
  purchaseId?: string;
  method?: string;
  status?: SupplierPaymentStatus;
  from?: string;
  to?: string;
  page: number;
}

export interface SupplierPaymentInput {
  supplierId: string;
  purchaseId?: string;
  method: string;
  amount: string;
  paymentDate?: string;
  reference?: string;
  note?: string;
}

export interface SupplierPaymentPatch {
  paymentDate?: string;
  method?: string;
  amount?: string;
  reference?: string;
  note?: string;
  reason?: string;
}

export const SUPPLIER_PAYMENT_LIMITS = { reference: 64, note: 500 } as const;

// ---- Purchase returns ----

export interface PurchaseReturnItem {
  id: string;
  purchaseItemId: string;
  product: { id: string; code: string; nameEn: string; nameBn: string; unitKey: string };
  quantity: string;
  unitPrice?: string;
  lineTotal?: string;
}

export interface PurchaseReturnSummary {
  id: string;
  code: string;
  purchase: { id: string; code: string };
  supplier: SupplierRef;
  returnDate: string;
  totalQuantity: string;
  totalAmount?: string;
  status: PurchaseStatus;
  createdBy: NamedRef;
  createdAt: string;
}

export interface PurchaseReturn extends PurchaseReturnSummary {
  note: string | null;
  version: number;
  items: PurchaseReturnItem[];
  voidedAt: string | null;
  voidReason: string | null;
  voidedBy: NamedRef | null;
  updatedAt: string;
}

export interface PurchaseReturnFilters {
  supplierId?: string;
  purchaseId?: string;
  status?: PurchaseStatus;
  from?: string;
  to?: string;
  page: number;
}

export interface PurchaseReturnInput {
  purchaseId: string;
  returnDate?: string;
  note?: string;
  items: { purchaseItemId: string; quantity: string }[];
}
