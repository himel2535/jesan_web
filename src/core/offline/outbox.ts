import { registerBackgroundSync } from './connectivity';
import { getOfflineDb, type OutboxEntry, type OutboxStatus } from './db';

/**
 * Outbox: a queue of mutations (creates) that were made while offline and are waiting to be
 * synced to the server. Each entry carries its own Idempotency-Key, so retrying is safe.
 */

export type NewOutboxEntry = Omit<
  OutboxEntry,
  'id' | 'status' | 'createdAt' | 'syncedAt' | 'error' | 'mismatch' | 'serverResponse'
>;

/** Add a mutation to the outbox. Returns the auto-generated ID. */
export async function enqueue(entry: NewOutboxEntry): Promise<number> {
  const db = await getOfflineDb();
  const id = await db.add('outbox', {
    ...entry,
    status: 'pending',
    createdAt: new Date().toISOString(),
    syncedAt: null,
    error: null,
    mismatch: null,
    serverResponse: null,
  });
  // Ask the SW to wake us when the device comes back online (Android Background Sync).
  void registerBackgroundSync();
  return id;
}

/** One entry by its id, or `undefined`. */
export async function getEntry(id: number): Promise<OutboxEntry | undefined> {
  const db = await getOfflineDb();
  return db.get('outbox', id);
}

/** All entries for a business, newest first. */
export async function listByBusiness(businessId: string): Promise<OutboxEntry[]> {
  const db = await getOfflineDb();
  const all = await db.getAllFromIndex('outbox', 'by-business', businessId);
  return all.reverse();
}

/** The signed-in user's pending entries (across businesses), oldest first — the sync order. */
export async function listPending(userId: string): Promise<OutboxEntry[]> {
  const db = await getOfflineDb();
  const pending = await db.getAllFromIndex('outbox', 'by-status', 'pending');
  return pending.filter((e) => e.userId === userId);
}

/** An entry left "syncing" by a page that closed mid-send goes back to pending. */
export async function resetStuck(userId: string): Promise<void> {
  const db = await getOfflineDb();
  const stuck = await db.getAllFromIndex('outbox', 'by-status', 'syncing');
  await Promise.all(
    stuck
      .filter((e) => e.userId === userId)
      .map((e) => db.put('outbox', { ...e, status: 'pending' })),
  );
}

/** Count of entries that have not been synced yet (pending + syncing). */
export async function pendingCount(userId?: string): Promise<number> {
  const db = await getOfflineDb();
  if (userId) {
    const all = await db.getAllFromIndex('outbox', 'by-user', userId);
    return all.filter((e) => e.status === 'pending' || e.status === 'syncing').length;
  }
  const pending = await db.countFromIndex('outbox', 'by-status', 'pending');
  const syncing = await db.countFromIndex('outbox', 'by-status', 'syncing');
  return pending + syncing;
}

/** Count of entries that were rejected by the server. */
export async function rejectedCount(userId?: string): Promise<number> {
  const db = await getOfflineDb();
  if (userId) {
    const all = await db.getAllFromIndex('outbox', 'by-user', userId);
    return all.filter((e) => e.status === 'rejected').length;
  }
  return db.countFromIndex('outbox', 'by-status', 'rejected');
}

/** Update an entry's status and optionally its error/response/mismatch. */
export async function updateStatus(
  id: number,
  status: OutboxStatus,
  extra?: Partial<Pick<OutboxEntry, 'error' | 'serverResponse' | 'mismatch' | 'syncedAt'>>,
): Promise<void> {
  const db = await getOfflineDb();
  const entry = await db.get('outbox', id);
  if (!entry) return;
  await db.put('outbox', { ...entry, status, ...extra });
}

/** Delete a single entry (e.g. a rejected one the user wants to discard). */
export async function remove(id: number): Promise<void> {
  const db = await getOfflineDb();
  await db.delete('outbox', id);
}

/** Delete all synced entries older than the given age (in ms). Default: 24 hours. */
export async function purgeSynced(maxAgeMs = 24 * 60 * 60 * 1000): Promise<number> {
  const db = await getOfflineDb();
  const cutoff = new Date(Date.now() - maxAgeMs).toISOString();
  // A synced entry still waited for by an unsent one is kept: that one needs its server id.
  const needed = new Set(
    (await db.getAll('outbox'))
      .filter((e) => e.status === 'pending' || e.status === 'syncing')
      .map((e) => e.dependsOn),
  );
  const tx = db.transaction('outbox', 'readwrite');
  const store = tx.objectStore('outbox');
  const index = store.index('by-status');
  let cursor = await index.openCursor('synced');
  let count = 0;
  while (cursor) {
    if (cursor.value.syncedAt && cursor.value.syncedAt < cutoff && !needed.has(cursor.value.id)) {
      await cursor.delete();
      count++;
    }
    cursor = await cursor.continue();
  }
  await tx.done;
  return count;
}

/** Delete all entries for a user (called on logout). */
export async function clearForUser(userId: string): Promise<void> {
  const db = await getOfflineDb();
  const tx = db.transaction('outbox', 'readwrite');
  const store = tx.objectStore('outbox');
  const index = store.index('by-user');
  let cursor = await index.openCursor(userId);
  while (cursor) {
    await cursor.delete();
    cursor = await cursor.continue();
  }
  await tx.done;
}
