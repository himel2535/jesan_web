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
});
