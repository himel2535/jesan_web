import { apiFetch } from '@/core/api/client';
import { ApiError } from '@/core/api/errors';
import { isOnline } from './connectivity';
import { getEntry, listPending, resetStuck, updateStatus } from './outbox';
import type { OutboxEntry } from './db';
import { isQueuedLineRef, realLineId } from './queued-lines';

/**
 * Sync engine: when online, processes the outbox queue one entry at a time (oldest first).
 * Each entry is sent with its Idempotency-Key, so double sends are safe.
 *
 * After each successful sync, `onSynced` is called so the UI can invalidate the right TanStack
 * Query keys and show the result. After a rejection, `onRejected` fires so the UI can show a
 * warning. After a mismatch, `onMismatch` fires for the alert banner.
 */

export interface SyncCallbacks {
  /** Called after a successful sync. The entry has the server response. */
  onSynced?: (entry: OutboxEntry) => void;
  /** Called when the server rejects the request (4xx). */
  onRejected?: (entry: OutboxEntry) => void;
  /** Called when the server accepted but its totals differ from the device's display values. */
  onMismatch?: (entry: OutboxEntry) => void;
}

/** Type-label → fields whose server value should be compared with the device's shown value. */
const MISMATCH_FIELDS: Record<string, string[]> = {
  order: ['totalAmount'],
  collection: ['amount'],
  delivery: ['totalAmount'],
  purchase: ['totalAmount'],
  expense: ['amount'],
  'supplier-payment': ['amount'],
};

function detectMismatch(
  type: string,
  body: unknown,
  serverResponse: unknown,
): Record<string, { device: string; server: string }> | null {
  const fields = MISMATCH_FIELDS[type];
  if (!fields || !body || !serverResponse) return null;

  const b = body as Record<string, unknown>;
  const s = serverResponse as Record<string, unknown>;
  const mismatches: Record<string, { device: string; server: string }> = {};

  for (const field of fields) {
    const deviceVal = findValue(b, field);
    const serverVal = findValue(s, field);
    if (deviceVal && serverVal && deviceVal !== serverVal) {
      mismatches[field] = { device: deviceVal, server: serverVal };
    }
  }

  return Object.keys(mismatches).length > 0 ? mismatches : null;
}

/** Find a value by key in a flat or nested object (e.g. items' totals are on the response). */
function findValue(obj: Record<string, unknown>, key: string): string | null {
  if (typeof obj[key] === 'string') return obj[key];
  // For orders: the total is computed by the server, present in the response root.
  return null;
}

let syncing = false;
let syncTimer: ReturnType<typeof setTimeout> | null = null;
let callbacks: SyncCallbacks = {};
let syncUserId: string | null = null;

/** Only the signed-in user's entries are sent (their cookie must match whose work it is). */
export function setSyncUser(userId: string | null): void {
  syncUserId = userId;
}

/** 401: the session ran out while offline; the entry waits for the next sign-in, it is not wrong. */
const RETRY_LATER_STATUSES = new Set([401, 408, 429]);

/** How long to wait between sync attempts (ms). */
const SYNC_INTERVAL_MS = 5_000;
/** How long to wait after a network error before trying again (ms). */
const RETRY_DELAY_MS = 15_000;

export function setSyncCallbacks(cb: SyncCallbacks): void {
  callbacks = cb;
}

/** Shown on a record whose queued order never reached the server (the outbox page translates it). */
export const DEPENDENCY_REJECTED = 'OFFLINE_DEPENDENCY_REJECTED';

type Ready = { entry: OutboxEntry } | 'wait' | 'reject';

/** A record naming a queued order waits for it, then carries the order's real id. */
async function resolveDependency(entry: OutboxEntry): Promise<Ready> {
  if (entry.dependsOn == null) return { entry };
  const parent = await getEntry(entry.dependsOn);
  if (!parent || parent.status === 'rejected') return 'reject';
  if (parent.status !== 'synced') return 'wait';
  const order = parent.serverResponse as { id?: unknown; items?: unknown } | null;
  if (typeof order?.id !== 'string') return 'reject';
  const body: Record<string, unknown> = {
    ...(entry.body as Record<string, unknown>),
    orderId: order.id,
  };

  // Lines named by their place in the queued order get the server's ids.
  if (Array.isArray(body.items)) {
    const saved = ((parent.body as { items?: { productId: string }[] } | null)?.items ?? []) as {
      productId: string;
    }[];
    const served = (Array.isArray(order.items) ? order.items : []) as {
      id: string;
      product: { id: string };
    }[];
    const items: unknown[] = [];
    for (const item of body.items as Record<string, unknown>[]) {
      if (!isQueuedLineRef(item.orderItemId)) {
        items.push(item);
        continue;
      }
      const id = realLineId(item.orderItemId, saved, served);
      if (!id) return 'reject';
      items.push({ ...item, orderItemId: id });
    }
    body.items = items;
  }
  return { entry: { ...entry, body } };
}

/** Process one entry from the outbox. Returns true if it was processed (success or rejection). */
async function syncOne(queued: OutboxEntry): Promise<boolean> {
  if (!queued.id) return false;
  const ready = await resolveDependency(queued);
  if (ready === 'wait') return true;
  if (ready === 'reject') {
    const error = { code: DEPENDENCY_REJECTED, message: DEPENDENCY_REJECTED };
    await updateStatus(queued.id, 'rejected', { error });
    callbacks.onRejected?.({ ...queued, status: 'rejected', error });
    return true;
  }
  const entry = ready.entry;
  if (!entry.id) return false;

  // Mark as syncing.
  await updateStatus(entry.id, 'syncing');

  try {
    const response = await apiFetch<unknown>(entry.endpoint, {
      method: entry.method,
      body: entry.body,
      headers: { 'Idempotency-Key': entry.idempotencyKey },
      timeoutMs: 30_000,
    });

    // Detect mismatch between device-shown values and server-computed values.
    const mismatch = detectMismatch(entry.type, entry.body, response);

    await updateStatus(entry.id, 'synced', {
      syncedAt: new Date().toISOString(),
      serverResponse: response,
      mismatch,
    });

    // Re-read the entry with updated fields for the callback.
    const updated: OutboxEntry = {
      ...entry,
      status: 'synced',
      syncedAt: new Date().toISOString(),
      serverResponse: response,
      mismatch,
    };

    callbacks.onSynced?.(updated);
    if (mismatch) callbacks.onMismatch?.(updated);

    return true;
  } catch (err) {
    if (err instanceof ApiError && err.isClientError && !RETRY_LATER_STATUSES.has(err.status)) {
      // 4xx: the request itself is wrong; retrying won't help.
      await updateStatus(entry.id, 'rejected', {
        error: { code: err.code, message: err.message, details: err.details },
      });
      const updated: OutboxEntry = {
        ...entry,
        status: 'rejected',
        error: { code: err.code, message: err.message, details: err.details },
      };
      callbacks.onRejected?.(updated);
      return true;
    }

    // Network/server error: revert to pending so it will be retried.
    await updateStatus(entry.id, 'pending');
    return false;
  }
}

/** Process all pending entries, one at a time, oldest first. */
async function syncAll(): Promise<void> {
  if (syncing || !isOnline() || !syncUserId) return;
  syncing = true;

  try {
    const pending = await listPending(syncUserId);
    for (const entry of pending) {
      if (!isOnline()) break;
      const processed = await syncOne(entry);
      if (!processed) {
        // Network error: wait longer before the next attempt.
        scheduleSyncAfter(RETRY_DELAY_MS);
        return;
      }
    }
  } finally {
    syncing = false;
  }
}

function scheduleSyncAfter(ms: number) {
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => void syncAll(), ms);
}

/** Start the periodic sync loop. Call once at app startup. */
export function startSyncEngine(): void {
  // Sync immediately, then periodically.
  void (syncUserId ? resetStuck(syncUserId) : Promise.resolve()).then(() => syncAll());
  scheduleSyncAfter(SYNC_INTERVAL_MS);
}

/** Stop the sync loop. */
export function stopSyncEngine(): void {
  if (syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }
  syncing = false;
}

/** Trigger an immediate sync attempt (e.g. when the app comes back online). */
export function triggerSync(): void {
  if (syncTimer) clearTimeout(syncTimer);
  void syncAll().finally(() => scheduleSyncAfter(SYNC_INTERVAL_MS));
}

export function isSyncing(): boolean {
  return syncing;
}
