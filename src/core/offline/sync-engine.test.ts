import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/core/api/errors';
import { _resetDbForTesting, clearAllOfflineData } from './db';
import { enqueue, listByBusiness } from './outbox';
import { setSyncCallbacks, setSyncUser, triggerSync } from './sync-engine';

const apiFetch = vi.fn();
vi.mock('@/core/api/client', () => ({ apiFetch: (...args: unknown[]) => apiFetch(...args) }));
vi.mock('./connectivity', () => ({ isOnline: () => true, registerBackgroundSync: vi.fn() }));

function entry(userId: string, overrides: Record<string, unknown> = {}) {
  return {
    type: 'collection',
    endpoint: '/b/cement/collections',
    method: 'POST' as const,
    body: { amount: '100.00' },
    idempotencyKey: crypto.randomUUID(),
    slug: 'cement',
    businessId: 'b1',
    userId,
    ...overrides,
  };
}

const httpError = (status: number, code: string) =>
  new ApiError({ kind: 'http', status, code, message: code });
const networkError = () =>
  new ApiError({ kind: 'network', status: 0, code: 'NETWORK', message: 'down' });

async function settle() {
  triggerSync();
  await vi.waitFor(async () => {
    const all = await listByBusiness('b1');
    expect(all.every((e) => e.status !== 'syncing')).toBe(true);
  });
  await new Promise((r) => setTimeout(r, 30));
}

describe('sync engine', () => {
  beforeEach(() => {
    _resetDbForTesting();
    apiFetch.mockReset();
    setSyncUser('u1');
    setSyncCallbacks({});
  });
  afterEach(async () => {
    setSyncUser(null);
    await clearAllOfflineData();
    _resetDbForTesting();
  });

  it('sends each entry with its own Idempotency-Key and marks it synced', async () => {
    apiFetch.mockResolvedValue({ id: 's1', amount: '100.00' });
    const id = await enqueue(entry('u1'));
    await settle();
    const [saved] = await listByBusiness('b1');
    expect(saved?.status).toBe('synced');
    const call = apiFetch.mock.calls[0]!;
    expect(call[0]).toBe('/b/cement/collections');
    expect((call[1] as { headers: Record<string, string> }).headers['Idempotency-Key']).toBe(
      saved?.idempotencyKey,
    );
    expect(id).toBeGreaterThan(0);
  });

  it('rejects an entry the API refuses and keeps its code', async () => {
    apiFetch.mockRejectedValue(httpError(409, 'CREDIT_LIMIT_EXCEEDED'));
    await enqueue(entry('u1'));
    await settle();
    const [saved] = await listByBusiness('b1');
    expect(saved?.status).toBe('rejected');
    expect(saved?.error?.code).toBe('CREDIT_LIMIT_EXCEEDED');
  });

  it('keeps an entry pending when the session ran out (401), the network failed or it was busy', async () => {
    for (const error of [httpError(401, 'UNAUTHORIZED'), networkError(), httpError(429, 'BUSY')]) {
      apiFetch.mockReset();
      apiFetch.mockRejectedValue(error);
      await clearAllOfflineData();
      _resetDbForTesting();
      await enqueue(entry('u1'));
      await settle();
      const [saved] = await listByBusiness('b1');
      expect(saved?.status).toBe('pending');
    }
  });

  it("never sends another user's entries", async () => {
    apiFetch.mockResolvedValue({});
    await enqueue(entry('u2'));
    await settle();
    expect(apiFetch).not.toHaveBeenCalled();
    const [other] = await listByBusiness('b1');
    expect(other?.status).toBe('pending');
  });

  it('sends a collection after the order it names and puts the real order id in it', async () => {
    apiFetch.mockImplementation(async (url: string) =>
      url.endsWith('/orders') ? { id: 'real-order' } : { id: 'col1' },
    );
    const order = await enqueue(
      entry('u1', { type: 'order', endpoint: '/b/cement/orders', body: { customerId: 'c1' } }),
    );
    await enqueue(
      entry('u1', { body: { amount: '50.00', orderId: `outbox:${order}` }, dependsOn: order }),
    );
    await settle();
    expect(apiFetch.mock.calls.map((c) => c[0])).toEqual([
      '/b/cement/orders',
      '/b/cement/collections',
    ]);
    const sent = apiFetch.mock.calls[1]![1] as { body: { orderId: string; amount: string } };
    expect(sent.body).toEqual({ amount: '50.00', orderId: 'real-order' });
    const all = await listByBusiness('b1');
    expect(all.every((e) => e.status === 'synced')).toBe(true);
  });

  it('waits while the order is still unsent, and rejects the collection if the order is refused', async () => {
    apiFetch.mockRejectedValue(httpError(409, 'CREDIT_LIMIT_EXCEEDED'));
    const order = await enqueue(
      entry('u1', { type: 'order', endpoint: '/b/cement/orders', body: { customerId: 'c1' } }),
    );
    await enqueue(entry('u1', { body: { orderId: `outbox:${order}` }, dependsOn: order }));
    await settle();
    // Only the order was tried; the collection was never sent with a made-up id.
    expect(apiFetch).toHaveBeenCalledTimes(1);
    const all = await listByBusiness('b1');
    const collection = all.find((e) => e.type === 'collection');
    expect(collection?.status).toBe('rejected');
    expect(collection?.error?.code).toBe('OFFLINE_DEPENDENCY_REJECTED');
  });

  it('keeps the collection pending while the order waits for the network', async () => {
    apiFetch.mockRejectedValue(networkError());
    const order = await enqueue(
      entry('u1', { type: 'order', endpoint: '/b/cement/orders', body: { customerId: 'c1' } }),
    );
    await enqueue(entry('u1', { body: { orderId: `outbox:${order}` }, dependsOn: order }));
    await settle();
    const all = await listByBusiness('b1');
    expect(all.map((e) => e.status)).toEqual(['pending', 'pending']);
  });

  it('sends a delivery for a queued order with the order and line ids the server gave', async () => {
    apiFetch.mockImplementation(async (url: string) =>
      url.endsWith('/orders')
        ? {
            id: 'real-order',
            items: [
              { id: 'l1', product: { id: 'p1' } },
              { id: 'l2', product: { id: 'p2' } },
            ],
          }
        : { id: 'del1' },
    );
    const order = await enqueue(
      entry('u1', {
        type: 'order',
        endpoint: '/b/cement/orders',
        body: { customerId: 'c1', items: [{ productId: 'p1' }, { productId: 'p2' }] },
      }),
    );
    await enqueue(
      entry('u1', {
        type: 'delivery',
        endpoint: '/b/cement/deliveries',
        body: {
          orderId: `outbox:${order}`,
          items: [
            { orderItemId: 'outbox-line:1', quantity: '3' },
            { orderItemId: 'outbox-line:0', quantity: '5' },
          ],
        },
        dependsOn: order,
      }),
    );
    await settle();
    const sent = apiFetch.mock.calls[1]![1] as { body: unknown };
    expect(sent.body).toEqual({
      orderId: 'real-order',
      items: [
        { orderItemId: 'l2', quantity: '3' },
        { orderItemId: 'l1', quantity: '5' },
      ],
    });
  });

  it('rejects a delivery whose line the order does not show, instead of guessing', async () => {
    apiFetch.mockResolvedValue({ id: 'real-order', items: [] });
    const order = await enqueue(
      entry('u1', {
        type: 'order',
        endpoint: '/b/cement/orders',
        body: { customerId: 'c1', items: [{ productId: 'p1' }] },
      }),
    );
    await enqueue(
      entry('u1', {
        type: 'delivery',
        endpoint: '/b/cement/deliveries',
        body: {
          orderId: `outbox:${order}`,
          items: [{ orderItemId: 'outbox-line:0', quantity: '1' }],
        },
        dependsOn: order,
      }),
    );
    await settle();
    expect(apiFetch).toHaveBeenCalledTimes(1);
    const delivery = (await listByBusiness('b1')).find((e) => e.type === 'delivery');
    expect(delivery?.status).toBe('rejected');
  });
});
