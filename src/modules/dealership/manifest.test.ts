import { describe, expect, it } from 'vitest';
import { can } from '@/core/auth/permissions';
import type { ModuleManifest } from '@/core/module-system/types';
import { dealershipManifest } from './manifest';
import { LOAN_REFRESH } from './balance-sheet/api';
import {
  CAPITAL_REFRESH,
  METHOD_TRANSFER_REFRESH,
  SETTINGS_REFRESH,
  TRANSFER_REFRESH,
} from './capital/api';
import { COMMISSION_ENTRY_REFRESH } from './commission/api';
import { EXPENSE_REFRESH } from './expenses/api';
import { OPENING_BALANCE_REFRESH } from './opening-balances/api';
import { SUPPLIER_PAYMENT_REFRESH } from './purchases/api';
import { PURCHASE_REFRESH } from './purchases/refresh';
import {
  COLLECTION_REFRESH,
  CUSTOMER_REFRESH,
  DELIVERY_REFRESH,
  ORDER_CREATE_REFRESH,
  ORDER_REFRESH,
} from './sales/refresh';
import { STOCK_REFRESH } from './stock/refresh';
import { getModuleManifest } from '@/modules/registry';
import {
  MANAGER_PERMISSIONS,
  OWNER_PERMISSIONS,
  SALESMAN_PERMISSIONS,
  business,
} from '../../../test/fixtures/me';
import { buildBusinessNav, findNavEntry } from '@/core/module-system/business-nav';
import en from '../../../messages/en.json';
import bn from '../../../messages/bn.json';

const keys = (permissions: string[]) =>
  buildBusinessNav(dealershipManifest, business({ permissions }), (key) => key).map((i) => i.key);

describe('can (UI hint only)', () => {
  it('handles single, anyOf and allOf rules', () => {
    expect(can(['a'], 'a')).toBe(true);
    expect(can(['a'], 'b')).toBe(false);
    expect(can(['b'], { anyOf: ['a', 'b'] })).toBe(true);
    expect(can(['a'], { allOf: ['a', 'b'] })).toBe(false);
    expect(can([], undefined)).toBe(true);
  });
});

describe('dealership sidebar by permission', () => {
  it('manager: no commission, no reports (owner-only / finance permissions)', () => {
    expect(keys(MANAGER_PERMISSIONS)).toEqual([
      'dashboard',
      'products',
      'customers',
      'suppliers',
      'purchases',
      'sales',
      'deliveries',
      'collections',
      'stock',
      'expenses',
      'employees',
      'salary',
      'cashbook',
      'bankAccounts',
      'settings',
    ]);
  });

  it('platform owner: everything, in the proposal order', () => {
    expect(keys(OWNER_PERMISSIONS)).toEqual([
      'dashboard',
      'products',
      'customers',
      'suppliers',
      'purchases',
      'sales',
      'deliveries',
      'collections',
      'stock',
      'expenses',
      'employees',
      'salary',
      'commission',
      'cashbook',
      'accounts',
      'bankAccounts',
      'capital',
      'balanceSheet',
      'reports',
      'settings',
    ]);
  });

  it('salesman sees Sales through sale.view.own; no permissions → only the dashboard', () => {
    expect(keys(SALESMAN_PERMISSIONS)).toEqual([
      'dashboard',
      'products',
      'customers',
      'sales',
      'stock',
    ]);
    expect(keys([])).toEqual(['dashboard']);
  });

  it('builds /b/[slug] links; only the dashboard is matched exactly', () => {
    const nav = buildBusinessNav(
      dealershipManifest,
      business({ permissions: OWNER_PERMISSIONS }),
      (k) => `L:${k}`,
    );
    expect(nav[0]).toMatchObject({ href: '/b/example-cement', exact: true, label: 'L:dashboard' });
    expect(nav.find((i) => i.key === 'sales')).toMatchObject({
      href: '/b/example-cement/sales',
      exact: false,
    });
  });

  it('finds feature entries by path; unknown paths and the dashboard are not features', () => {
    expect(findNavEntry(dealershipManifest, ['sales'])?.key).toBe('sales');
    expect(findNavEntry(dealershipManifest, ['nope'])).toBeUndefined();
    expect(findNavEntry(dealershipManifest, [])).toBeUndefined();
  });

  it('the registry maps business types to modules', () => {
    expect(getModuleManifest('dealership')).toBe(dealershipManifest);
    expect(getModuleManifest('manufacturing')).toBeUndefined();
  });

  it('shows Capital & fund with only an opening-balance permission', () => {
    expect(keys(['opening.balance.view'])).toContain('capital');
    expect(keys(['opening.balance.manage'])).toContain('capital');
    expect(keys(['opening.balance.view'])).not.toContain('settings');
    expect(keys([])).not.toContain('capital');
  });
});

describe('module settings tabs', () => {
  it('every settingsSections entry has a labelKey translated in both languages', () => {
    const read = (messages: unknown, path: string) =>
      path
        .split('.')
        .reduce<unknown>((acc, key) => (acc as Record<string, unknown>)?.[key], messages);
    const manifest: ModuleManifest = dealershipManifest;
    for (const section of manifest.settingsSections ?? []) {
      expect(read(en, section.labelKey)).toBeTypeOf('string');
      expect(read(bn, section.labelKey)).toBeTypeOf('string');
    }
  });
});

/** Money on screen is never old: whatever moves a figure asks for it again at once. */
describe('what refreshes the cards of a list page', () => {
  it('Sales: everything that adds, corrects or voids a sale', () => {
    for (const list of [
      ORDER_CREATE_REFRESH,
      ORDER_REFRESH,
      DELIVERY_REFRESH,
      OPENING_BALANCE_REFRESH,
    ]) {
      expect(list).toContain('salesSummary');
    }
  });

  it('Purchases: everything that adds, corrects or voids a purchase', () => {
    for (const list of [PURCHASE_REFRESH, OPENING_BALANCE_REFRESH]) {
      expect(list).toContain('purchasesSummary');
    }
  });

  it('Collections: the cards follow a collection, the rows whatever moves a balance', () => {
    for (const list of [COLLECTION_REFRESH, OPENING_BALANCE_REFRESH]) {
      expect(list).toContain('collectionsSummary');
      expect(list).toContain('reportsCollections');
    }
    for (const list of [COLLECTION_REFRESH, ORDER_REFRESH, DELIVERY_REFRESH, CUSTOMER_REFRESH]) {
      expect(list).toContain('collections');
    }
  });

  it('Capital & Fund: whatever moves money, stock or a balance', () => {
    const { expense, manual, supplier_payment, product_stock } = dealershipManifest.changeEntities;
    for (const list of [
      CAPITAL_REFRESH,
      TRANSFER_REFRESH,
      METHOD_TRANSFER_REFRESH,
      SETTINGS_REFRESH,
      LOAN_REFRESH,
      COLLECTION_REFRESH,
      ORDER_REFRESH,
      DELIVERY_REFRESH,
      CUSTOMER_REFRESH,
      PURCHASE_REFRESH,
      SUPPLIER_PAYMENT_REFRESH,
      EXPENSE_REFRESH,
      COMMISSION_ENTRY_REFRESH,
      STOCK_REFRESH,
      OPENING_BALANCE_REFRESH,
      expense.invalidate,
      manual.invalidate,
      supplier_payment.invalidate,
      product_stock.invalidate,
    ]) {
      expect(list).toContain('fundPosition');
    }
  });

  it('an approved request refreshes the same figures as a change made directly', () => {
    const { sales_order, delivery, purchase, collection, customer } =
      dealershipManifest.changeEntities;
    expect(sales_order.invalidate).toEqual(ORDER_REFRESH);
    expect(delivery.invalidate).toEqual(DELIVERY_REFRESH);
    expect(purchase.invalidate).toEqual(PURCHASE_REFRESH);
    expect(collection.invalidate).toEqual(COLLECTION_REFRESH);
    expect(customer.invalidate).toEqual(CUSTOMER_REFRESH);
  });
});
