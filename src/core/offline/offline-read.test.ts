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

  it('gives a small list back exactly as the API sent it', async () => {
    const methods = await readOffline<{ items: unknown[]; extra: number }>(
      '/b/cement/collection-methods',
    );
    expect(methods).toEqual({ items: [{ key: 'cash' }], extra: 1 });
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
