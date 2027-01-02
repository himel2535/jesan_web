import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { _resetDbForTesting, clearAllOfflineData } from './db';
import {
  clearForUser,
  enqueue,
  listByBusiness,
  listPending,
  pendingCount,
  purgeSynced,
  rejectedCount,
  remove,
  updateStatus,
} from './outbox';

vi.mock('./connectivity', () => ({ registerBackgroundSync: vi.fn() }));

function makeEntry(overrides: Record<string, unknown> = {}) {
  return {
    type: 'order',
    endpoint: '/b/test-biz/orders',
    method: 'POST' as const,
    body: { items: [{ productId: 'p1', quantity: '10' }] },
    idempotencyKey: crypto.randomUUID(),
    slug: 'test-biz',
    businessId: 'biz-1',
    userId: 'user-1',
    ...overrides,
  };
}

describe('outbox', () => {
  beforeEach(() => {
    _resetDbForTesting();
  });

  afterEach(async () => {
    try {
      await clearAllOfflineData();
    } catch {
      // DB may already be gone.
    }
    _resetDbForTesting();
  });

  it('enqueues an entry and retrieves it by business', async () => {
    const id = await enqueue(makeEntry());
    expect(id).toBeGreaterThan(0);

    const entries = await listByBusiness('biz-1');
    expect(entries).toHaveLength(1);
    expect(entries[0]!.type).toBe('order');
    expect(entries[0]!.status).toBe('pending');
    expect(entries[0]!.syncedAt).toBeNull();
  });

  it('lists pending entries oldest first', async () => {
    await enqueue(makeEntry({ idempotencyKey: 'a' }));
    await enqueue(makeEntry({ idempotencyKey: 'b' }));
    await enqueue(makeEntry({ idempotencyKey: 'c', businessId: 'biz-2' }));

    const pending = await listPending('user-1');
    expect(pending).toHaveLength(3);
    expect(pending[0]!.idempotencyKey).toBe('a');
    expect(pending[2]!.idempotencyKey).toBe('c');
  });

  it('counts pending and rejected entries', async () => {
    const id1 = await enqueue(makeEntry());
    await enqueue(makeEntry());
    await updateStatus(id1, 'rejected', {
      error: { code: 'BAD_REQUEST', message: 'nope' },
    });

    expect(await pendingCount()).toBe(1);
    expect(await rejectedCount()).toBe(1);
  });

  it('counts pending by user', async () => {
    await enqueue(makeEntry({ userId: 'user-1' }));
    await enqueue(makeEntry({ userId: 'user-2' }));

    expect(await pendingCount('user-1')).toBe(1);
    expect(await pendingCount('user-2')).toBe(1);
  });

  it('removes an entry', async () => {
    const id = await enqueue(makeEntry());
    await remove(id);
    expect(await listByBusiness('biz-1')).toHaveLength(0);
  });

  it('purges old synced entries', async () => {
    const id1 = await enqueue(makeEntry());
    const id2 = await enqueue(makeEntry());

    await updateStatus(id1, 'synced', {
      syncedAt: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
    });
    await updateStatus(id2, 'synced', {
      syncedAt: new Date().toISOString(),
    });

    const purged = await purgeSynced(24 * 60 * 60 * 1000);
    expect(purged).toBe(1);
    expect(await listByBusiness('biz-1')).toHaveLength(1);
  });

  it('keeps an old synced order that an unsent collection is still waiting for', async () => {
    const order = await enqueue(makeEntry());
    await updateStatus(order, 'synced', {
      syncedAt: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
      serverResponse: { id: 'real' },
    });
    const other = await enqueue(makeEntry());
    await updateStatus(other, 'synced', {
      syncedAt: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
    });
    await enqueue(makeEntry({ type: 'collection', dependsOn: order }));

    expect(await purgeSynced(24 * 60 * 60 * 1000)).toBe(1);
    const left = (await listByBusiness('biz-1')).map((e) => e.id);
    expect(left).toContain(order);
    expect(left).not.toContain(other);
  });

  it('clears entries for a specific user', async () => {
    await enqueue(makeEntry({ userId: 'user-1' }));
    await enqueue(makeEntry({ userId: 'user-2' }));

    await clearForUser('user-1');
    const all = await listByBusiness('biz-1');
    expect(all).toHaveLength(1);
    expect(all[0]!.userId).toBe('user-2');
  });

  it('listByBusiness returns newest first', async () => {
    await enqueue(makeEntry({ idempotencyKey: 'first' }));
    await enqueue(makeEntry({ idempotencyKey: 'second' }));

    const entries = await listByBusiness('biz-1');
    expect(entries[0]!.idempotencyKey).toBe('second');
    expect(entries[1]!.idempotencyKey).toBe('first');
  });
});
