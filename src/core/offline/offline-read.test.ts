import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { _resetDbForTesting, clearAllOfflineData } from './db';
import { readOffline } from './offline-read';
import { saveReferenceData } from './reference-data';
import { getOfflineDb } from './db';

const customers = [
  {
    id: 'c1',
    code: 'C-00001',
    nameEn: 'Sample Store One',
    nameBn: 'এক',
    phone: '01700',
    isActive: true,
  },
  {
    id: 'c2',
    code: 'C-00002',
    nameEn: 'Advance Shop',
    nameBn: 'অগ্রিম',
    phone: '01800',
    isActive: true,
  },
  {
    id: 'c3',
    code: 'C-00003',
    nameEn: 'Closed Shop',
    nameBn: null,
    phone: '01900',
    isActive: false,
  },
  ...Array.from({ length: 12 }, (_, i) => ({
    id: `x${i}`,
    code: `X-${String(i).padStart(5, '0')}`,
    nameEn: `Zed ${String(i).padStart(2, '0')}`,
    nameBn: null,
    phone: `02${i}`,
    isActive: true,
  })),
];

async function seed() {
  await saveReferenceData('b1', 'customers', customers);
  await saveReferenceData('b1', 'collection-methods', [{ key: 'cash' }], {
    items: [{ key: 'cash' }],
    extra: 1,
  });
  const db = await getOfflineDb();
  await db.put('sync-meta', {
    key: 'slug:cement',
    entity: 'slug',
    businessId: 'b1',
    lastSyncAt: new Date().toISOString(),
  });
}

describe('readOffline', () => {
  beforeEach(async () => {
    _resetDbForTesting();
    await seed();
  });
  afterEach(async () => {
    await clearAllOfflineData();
    _resetDbForTesting();
  });

  it('pages the active customers by name, ten at a time, as the API does', async () => {
    const first = await readOffline<{ items: { id: string }[]; total: number; page: number }>(
      '/b/cement/customers',
      { page: 1, sort: 'name' },
    );
    expect(first?.total).toBe(14);
    expect(first?.items).toHaveLength(10);
    expect(first?.items[0]?.id).toBe('c2');
    const second = await readOffline<{ items: unknown[]; page: number }>('/b/cement/customers', {
      page: 2,
      sort: 'name',
    });
    expect(second?.items).toHaveLength(4);
    expect(second?.page).toBe(2);
  });

  it('searches name, code and phone, and can show the inactive ones', async () => {
    const byName = await readOffline<{ items: { id: string }[] }>('/b/cement/customers', {
      search: 'advance',
    });
    expect(byName?.items.map((c) => c.id)).toEqual(['c2']);
    const byCode = await readOffline<{ items: { id: string }[] }>('/b/cement/customers', {
      search: 'c-00001',
    });
    expect(byCode?.items.map((c) => c.id)).toEqual(['c1']);
    const inactive = await readOffline<{ items: { id: string }[] }>('/b/cement/customers', {
      active: 'false',
    });
    expect(inactive?.items.map((c) => c.id)).toEqual(['c3']);
    const all = await readOffline<{ total: number }>('/b/cement/customers', { active: 'all' });
    expect(all?.total).toBe(15);
  });

  it('gives the payment accounts back as the API sent them', async () => {
    await saveReferenceData('b1', 'payment-accounts', [{ id: 'a1' }], {
      items: [{ id: 'a1', channel: 'bkash', isActive: true }],
      channels: ['cash', 'bkash'],
    });
    expect(await readOffline('/b/cement/payment-accounts')).toEqual({
      items: [{ id: 'a1', channel: 'bkash', isActive: true }],
      channels: ['cash', 'bkash'],
    });
  });

  it('gives a small list back exactly as the API sent it', async () => {
    const methods = await readOffline<{ items: unknown[]; extra: number }>(
      '/b/cement/collection-methods',
    );
    expect(methods).toEqual({ items: [{ key: 'cash' }], extra: 1 });
  });

  it('answers open orders by customer, and one order with its lines', async () => {
    const mk = (id: string, customerId: string) => ({ id, customer: { id: customerId } });
    await saveReferenceData('b1', 'orders', [
      ...Array.from({ length: 12 }, (_, i) => mk(`o${i}`, 'c1')),
      mk('p1', 'c2'),
    ]);
    await saveReferenceData('b1', 'order-details', [{ id: 'o3', items: [{ id: 'i1' }] }]);

    const mine = await readOffline<{ items: { id: string }[]; total: number }>('/b/cement/orders', {
      status: 'open',
      customerId: 'c1',
      page: 2,
    });
    expect(mine?.total).toBe(12);
    expect(mine?.items.map((o) => o.id)).toEqual(['o10', 'o11']);
    const all = await readOffline<{ total: number }>('/b/cement/orders?status=open');
    expect(all?.total).toBe(13);

    expect(await readOffline('/b/cement/orders/o3')).toEqual({
      id: 'o3',
      items: [{ id: 'i1' }],
    });
    // Not kept, or not a question this device can answer exactly.
    expect(await readOffline('/b/cement/orders/zzz')).toBeUndefined();
    expect(await readOffline('/b/cement/orders', { status: 'delivered' })).toBeUndefined();
    expect(await readOffline('/b/cement/orders', { status: 'open', srId: 's1' })).toBeUndefined();
    expect(await readOffline('/b/cement/suppliers/s1')).toBeUndefined();
  });

  it('gives one customer as the list kept it, and nothing for other records', async () => {
    expect(await readOffline<{ id: string }>('/b/cement/customers/c2')).toMatchObject({
      id: 'c2',
      nameEn: 'Advance Shop',
    });
    expect(await readOffline('/b/cement/customers/nobody')).toBeUndefined();
    expect(await readOffline('/b/cement/customers/c2', { expand: 'x' })).toBeUndefined();
    expect(await readOffline('/b/cement/products/p1')).toBeUndefined();
  });

  it('does not guess: an unknown filter, list, business or cache gives undefined', async () => {
    expect(await readOffline('/b/cement/customers', { areaId: 'a1' })).toBeUndefined();
    expect(await readOffline('/b/cement/customers', { sort: 'balance' })).toBeUndefined();
    expect(await readOffline('/b/cement/orders', { page: 1 })).toBeUndefined();
    expect(await readOffline('/b/elsewhere/customers', {})).toBeUndefined();
    expect(await readOffline('/b/cement/products', {})).toBeUndefined();
    expect(await readOffline('/auth/me')).toBeUndefined();
  });
});
