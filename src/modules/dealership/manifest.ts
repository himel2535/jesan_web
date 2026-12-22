import type { ModuleManifest } from '@/core/module-system/types';
import { ACCOUNT_MONEY } from './bank-accounts/keys';

/**
 * What every list page asks for when it is opened with no filter: one page of ten rows. The
 * module's own hooks drop unset filters before building the key, so this is the whole key
 * (`nav-prefetch.test.ts` asserts it against each hook).
 */
const FIRST_PAGE = { page: 1 } as const;

/**
 * Generic dealership module (one module for every dealership business; names, units and rules
 * come from the business's data, never from code). Sidebar order follows proposal §7.
 *
 * Permissions only decide what is SHOWN; jesan-api enforces them (403 / omitted fields).
 * Commission and reports need owner-only or finance permissions, so a manager never sees them.
 */
export const dealershipManifest = {
  type: 'dealership',
  namespace: 'dealership',
  nav: [
    { key: 'dashboard', path: '', icon: 'dashboard', prefetch: 'hover' },
    {
      key: 'products',
      path: 'products',
      icon: 'package',
      permission: 'product.view',
      prefetch: 'hover',
      listPrefetch: { entity: 'products', path: 'products', params: FIRST_PAGE },
    },
    {
      key: 'customers',
      path: 'customers',
      icon: 'users',
      permission: 'customer.view',
      prefetch: 'hover',
      listPrefetch: { entity: 'customers', path: 'customers', params: FIRST_PAGE },
    },
    {
      key: 'suppliers',
      path: 'suppliers',
      icon: 'truck',
      permission: 'supplier.view',
      prefetch: 'hover',
      listPrefetch: { entity: 'suppliers', path: 'suppliers', params: FIRST_PAGE },
    },
    {
      key: 'purchases',
      path: 'purchases',
      icon: 'cart',
      permission: 'purchase.view',
      prefetch: 'hover',
      listPrefetch: { entity: 'purchases', path: 'purchases', params: FIRST_PAGE },
    },
    {
      key: 'sales',
      path: 'sales',
      icon: 'receipt',
      permission: { anyOf: ['sale.view.all', 'sale.view.own'] },
      prefetch: 'hover',
      listPrefetch: { entity: 'orders', path: 'orders', params: FIRST_PAGE },
    },
    {
      key: 'deliveries',
      path: 'deliveries',
      icon: 'truck',
      permission: 'delivery.view',
      prefetch: 'hover',
      listPrefetch: { entity: 'deliveries', path: 'deliveries', params: FIRST_PAGE },
    },
    {
      key: 'collections',
      path: 'collections',
      icon: 'wallet',
      permission: 'collection.view',
      prefetch: 'hover',
      listPrefetch: { entity: 'collections', path: 'collections', params: FIRST_PAGE },
    },
    {
      key: 'stock',
      path: 'stock',
      icon: 'boxes',
      permission: 'stock.view',
      prefetch: 'hover',
      listPrefetch: { entity: 'stock', path: 'stock', params: FIRST_PAGE },
    },
    {
      key: 'expenses',
      path: 'expenses',
      icon: 'receipt',
      permission: 'expense.view',
      prefetch: 'hover',
      listPrefetch: { entity: 'expenses', path: 'expenses', params: FIRST_PAGE },
    },
    {
      key: 'cashbook',
      path: 'cashbook',
      icon: 'wallet',
      permission: 'cashbook.view',
      prefetch: 'hover',
    },
    { key: 'accounts', path: 'accounts', icon: 'wallet', permission: 'ledger.view' },
    {
      key: 'bankAccounts',
      path: 'bank-accounts',
      icon: 'landmark',
      permission: { anyOf: ['cashbook.view', 'payment.account.manage'] },
    },
    // The owner's capital, transfers between their businesses and the fund (owner-only).
    { key: 'capital', path: 'capital', icon: 'landmark', permission: 'capital.view' },
    // The owner's balance sheet and the loans it owes (owner-only).
    { key: 'balanceSheet', path: 'balance-sheet', icon: 'scale', permission: 'capital.view' },
    { key: 'commission', path: 'commission', icon: 'percent', permission: 'commission.view' },
    { key: 'reports', path: 'reports', icon: 'chart', permission: 'reports.finance.view' },
    {
      key: 'settings',
      path: 'settings',
      icon: 'settings',
      permission: {
        anyOf: ['settings.view', 'opening.balance.view', 'opening.balance.manage'],
      },
    },
  ],
  // Opening Balance is a dealership tab inside core's Settings (core never imports a module).
  settingsSections: [
    {
      key: 'openingBalance',
      path: 'opening-balance',
      permission: { anyOf: ['opening.balance.view', 'opening.balance.manage'] },
      labelKey: 'dealership.openingBalances.tab',
    },
  ],
  // Change requests (core approvals inbox): record page + what an approval refreshes.
  changeEntities: {
    product: { path: 'products/:id', invalidate: ['products'] },
    customer: { path: 'customers/:id', invalidate: ['customers'] },
    // A category's status shows in every product row too.
    product_category: { path: 'products/categories/:id', invalidate: ['categories', 'products'] },
    // A purchase changes stock and last purchase prices; a large adjustment only the stock.
    purchase: {
      path: 'purchases/:id',
      invalidate: ['purchases', 'stock', 'products', ...ACCOUNT_MONEY],
    },
    product_stock: { path: 'stock/:id', invalidate: ['stock'] },
    // An order holds the prices, so correcting one re-prices its delivered lines and the ledger.
    sales_order: {
      path: 'sales/:id',
      invalidate: ['orders', 'deliveries', 'customers', 'ledger'],
    },
    // A delivery moves stock and the customer's balance.
    delivery: {
      path: 'deliveries/:id',
      invalidate: ['deliveries', 'orders', 'stock', 'customers', 'ledger'],
    },
    collection: {
      path: 'collections/:id',
      invalidate: ['collections', 'customers', 'ledger', ...ACCOUNT_MONEY],
    },
    expense: { path: 'expenses/:id', invalidate: ['expenses', 'cashBook', ...ACCOUNT_MONEY] },
    // A type's status shows on every expense row that uses it.
    expense_category: {
      path: 'expenses/categories/:id',
      invalidate: ['expenseCategories', 'expenses'],
    },
    manual: {
      path: 'accounts',
      invalidate: ['accountsSummary', 'accountsLedger', ...ACCOUNT_MONEY],
    },
    supplier_payment: {
      path: 'accounts',
      invalidate: ['accountsSummary', 'accountsLedger', ...ACCOUNT_MONEY],
    },
  },
} as const satisfies ModuleManifest;
