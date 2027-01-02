import { openDB, type DBSchema, type IDBPDatabase } from 'idb';

/**
 * IndexedDB schema for offline support. Three object stores:
 *
 * - `outbox`: queued mutations (POST requests) waiting to be synced when online.
 * - `reference-data`: cached lookup data (customers, products, methods) for offline forms.
 * - `sync-meta`: per-entity sync timestamps so we know how stale the cache is.
 *
 * The database is scoped to the signed-in user: cleared on logout or user switch.
 */

export type OutboxStatus = 'pending' | 'syncing' | 'synced' | 'rejected';

export interface OutboxEntry {
  /** Auto-incremented primary key. */
  id?: number;
  /** What kind of record: 'order', 'collection', 'delivery', 'purchase', 'expense', 'supplier-payment'. */
  type: string;
  /** POST endpoint, e.g. '/b/my-biz/orders'. */
  endpoint: string;
  /** HTTP method — always POST for creates. */
  method: 'POST';
  /** The request body (the form's input object). */
  body: unknown;
  /** The Idempotency-Key generated when the form was opened: prevents double entries on retry. */
  idempotencyKey: string;
  /** Business slug for display and routing. */
  slug: string;
  /** Business ID for query key invalidation after sync. */
  businessId: string;
  /** Current sync status. */
  status: OutboxStatus;
  /** When the entry was created on this device (ISO string). */
  createdAt: string;
  /** When the entry was successfully synced (ISO string), or null. */
  syncedAt: string | null;
  /** Error from the server when status is 'rejected'. */
  error: { code: string; message: string; details?: unknown } | null;
  /**
   * When the server's computed values differ from what was shown on the device.
   * E.g. { grandTotal: { device: "5700.00", server: "5600.00" } }.
   */
  mismatch: Record<string, { device: string; server: string }> | null;
  /** The server's response after successful sync, for reference number etc. */
  serverResponse: unknown | null;
  /** User ID who created this entry (for multi-user safety). */
  userId: string;
  /** What the outbox row shows: who it is for and the amount the user saw (display only). */
  summary?: { party?: string; amount?: string } | null;
  /**
   * Another outbox entry that must reach the server first. The body then carries `outbox:<id>`
   * in `orderId`, which is replaced with the real id once that entry has synced.
   */
  dependsOn?: number | null;
}

export interface ReferenceDataEntry {
  /** Composite key: `${businessId}:${entity}`, e.g. 'abc123:customers'. */
  key: string;
  /** The entity name: 'customers', 'products', 'collection-methods', etc. */
  entity: string;
  /** Business ID. */
  businessId: string;
  /** The cached data (array of items). */
  data: unknown[];
  /** The whole answer of a small, unpaged list (it can carry more than `items`). */
  raw?: unknown;
  /** When this was last fetched from the server (ISO string). */
  fetchedAt: string;
}

export interface SyncMetaEntry {
  /** Same composite key as reference-data: `${businessId}:${entity}`. */
  key: string;
  entity: string;
  businessId: string;
  /** Last successful sync time (ISO string). */
  lastSyncAt: string;
}

interface JesanOfflineDB extends DBSchema {
  outbox: {
    key: number;
    value: OutboxEntry;
    indexes: {
      'by-status': OutboxStatus;
      'by-business': string;
      'by-user': string;
    };
  };
  'reference-data': {
    key: string;
    value: ReferenceDataEntry;
    indexes: {
      'by-business': string;
    };
  };
  'sync-meta': {
    key: string;
    value: SyncMetaEntry;
    indexes: {
      'by-business': string;
    };
  };
}

const DB_NAME = 'jesan-offline';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<JesanOfflineDB>> | null = null;

export function getOfflineDb(): Promise<IDBPDatabase<JesanOfflineDB>> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB is not available'));
  }
  dbPromise ??= openDB<JesanOfflineDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      // Outbox store
      const outbox = db.createObjectStore('outbox', {
        keyPath: 'id',
        autoIncrement: true,
      });
      outbox.createIndex('by-status', 'status');
      outbox.createIndex('by-business', 'businessId');
      outbox.createIndex('by-user', 'userId');

      // Reference data store
      const refData = db.createObjectStore('reference-data', { keyPath: 'key' });
      refData.createIndex('by-business', 'businessId');

      // Sync metadata store
      const syncMeta = db.createObjectStore('sync-meta', { keyPath: 'key' });
      syncMeta.createIndex('by-business', 'businessId');
    },
  });
  return dbPromise;
}

/** Wipe all offline data: called on logout or user switch. */
export async function clearAllOfflineData(): Promise<void> {
  const db = await getOfflineDb();
  const tx = db.transaction(['outbox', 'reference-data', 'sync-meta'], 'readwrite');
  await Promise.all([
    tx.objectStore('outbox').clear(),
    tx.objectStore('reference-data').clear(),
    tx.objectStore('sync-meta').clear(),
    tx.done,
  ]);
}

/** Reset the DB singleton (for tests). */
export function _resetDbForTesting(): void {
  dbPromise = null;
}

/** Wipe only another user's data, keeping the current user's outbox entries. */
export async function clearOtherUserData(currentUserId: string): Promise<void> {
  const db = await getOfflineDb();
  const tx = db.transaction('outbox', 'readwrite');
  const store = tx.objectStore('outbox');
  let cursor = await store.openCursor();
  while (cursor) {
    // Work another user saved but has not sent stays for them; only their finished rows go.
    const { userId, status } = cursor.value;
    if (userId !== currentUserId && (status === 'synced' || status === 'rejected')) {
      await cursor.delete();
    }
    cursor = await cursor.continue();
  }
  await tx.done;
}
