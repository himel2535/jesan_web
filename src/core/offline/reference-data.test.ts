import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { _resetDbForTesting, clearAllOfflineData } from './db';
import { getCachedReferenceData, syncOpenOrders } from './reference-data';

const apiFetch = vi.fn();
vi.mock('@/core/api/client', () => ({ apiFetch: (...args: unknown[]) => apiFetch(...args) }));
vi.mock('./connectivity', () => ({ isOnline: () => true }));

const order = (i: number, delivered = '0') => ({
  id: `o${i}`,
  totalQuantity: '10',
  deliveredQuantity: delivered,
  totalAmount: '100.00',
});

/** The API: ten to a page, open orders newest first, a detail per order. */
function serve(total: number, delivered: Record<string, string> = {}) {
  apiFetch.mockImplementation(async (url: string) => {
    const detail = /\/orders\/(o\d+)$/.exec(url);
    if (detail) return { ...order(0), id: detail[1], items: [{ id: `i-${detail[1]}` }] };
    const page = Number(/page=(\d+)/.exec(url)?.[1] ?? 1);
    const all = Array.from({ length: total }, (_, i) => order(i, delivered[`o${i}`]));
    return { items: all.slice((page - 1) * 10, page * 10), page, pageSize: 10, total };
  });
}

describe('syncOpenOrders', () => {
  beforeEach(() => {
    _resetDbForTesting();
    apiFetch.mockReset();
  });
  afterEach(async () => {
    await clearAllOfflineData();
    _resetDbForTesting();
  });

  it('keeps every open order with its lines', async () => {
    serve(23);
    expect(await syncOpenOrders('cement', 'b1')).toBe(true);
    expect((await getCachedReferenceData('b1', 'orders'))?.data).toHaveLength(23);
    expect((await getCachedReferenceData('b1', 'order-details'))?.data).toHaveLength(23);
  });

  it('fetches again only the orders whose figures changed', async () => {
    serve(12);
    await syncOpenOrders('cement', 'b1');
    apiFetch.mockClear();
    serve(12, { o4: '3' });
    await syncOpenOrders('cement', 'b1');
    const details = apiFetch.mock.calls.filter((c) => /\/orders\/o\d+$/.test(String(c[0])));
    expect(details.map((c) => c[0])).toEqual(['/b/cement/orders/o4']);
  });

  it('keeps at most 500 orders', async () => {
    serve(530);
    await syncOpenOrders('cement', 'b1');
    expect((await getCachedReferenceData('b1', 'orders'))?.data).toHaveLength(500);
  });
});

describe('syncOpenOrders, one at a time', () => {
  beforeEach(() => {
    _resetDbForTesting();
    apiFetch.mockReset();
  });
  afterEach(async () => {
    await clearAllOfflineData();
    _resetDbForTesting();
  });

  it('runs a request made meanwhile once more after the running one, not beside it', async () => {
    serve(3);
    const first = syncOpenOrders('cement', 'b1');
    const second = syncOpenOrders('cement', 'b1');
    const third = syncOpenOrders('cement', 'b1');
    expect(await Promise.all([first, second, third])).toEqual([true, true, true]);
    // Each run reads the list's first page once: two runs (the one going, one more), not three.
    const listReads = apiFetch.mock.calls.filter(([url]) =>
      /orders\?status=open&page=1$/.test(url),
    );
    expect(listReads).toHaveLength(2);
  });
});
