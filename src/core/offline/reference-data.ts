import { getOfflineDb, type ReferenceDataEntry } from './db';
import { apiFetch } from '@/core/api/client';
import { isOnline } from './connectivity';

/**
 * Reference data cache: customers, products, methods, units, etc.
 * Fetched from the API when online and stored in IndexedDB for offline form use.
 */

const STALE_AFTER_MS = 5 * 60 * 1000; // 5 minutes

function cacheKey(businessId: string, entity: string): string {
  return `${businessId}:${entity}`;
}

/** Save fetched data to IndexedDB. */
export async function saveReferenceData(
  businessId: string,
  entity: string,
  data: unknown[],
): Promise<void> {
  const db = await getOfflineDb();
  await db.put('reference-data', {
    key: cacheKey(businessId, entity),
    entity,
    businessId,
    data,
    fetchedAt: new Date().toISOString(),
  });

  // Update sync meta.
  await db.put('sync-meta', {
    key: cacheKey(businessId, entity),
    entity,
    businessId,
    lastSyncAt: new Date().toISOString(),
  });
}

/** Read cached data from IndexedDB. Returns null if not cached. */
export async function getCachedReferenceData(
  businessId: string,
  entity: string,
): Promise<ReferenceDataEntry | null> {
  try {
    const db = await getOfflineDb();
    const entry = await db.get('reference-data', cacheKey(businessId, entity));
    return entry ?? null;
  } catch {
    return null;
  }
}

/** Is the cached data fresh enough to use without re-fetching? */
export function isFresh(entry: ReferenceDataEntry | null): boolean {
  if (!entry) return false;
  return Date.now() - new Date(entry.fetchedAt).getTime() < STALE_AFTER_MS;
}

/** The entities a business needs cached for offline forms. */
export interface RefDataConfig {
  entity: string;
  /** API path relative to the business base, e.g. 'customers?active=true&page=1&pageSize=10000'. */
  path: string;
  /** How to extract the items array from the response. Default: `r => r.items`. */
  extract?: (response: unknown) => unknown[];
}

const defaultExtract = (r: unknown) => {
  const obj = r as Record<string, unknown>;
  if (Array.isArray(obj.items)) return obj.items;
  if (Array.isArray(r)) return r;
  return [];
};

/** The reference data every dealership business caches for offline. */
export const DEALERSHIP_REF_DATA: RefDataConfig[] = [
  {
    entity: 'customers',
    path: 'customers?active=true&pageSize=10000',
    extract: (r) => (r as { items: unknown[] }).items ?? [],
  },
  {
    entity: 'products',
    path: 'products?active=true&pageSize=10000',
    extract: (r) => (r as { items: unknown[] }).items ?? [],
  },
  { entity: 'collection-methods', path: 'collection-methods' },
  { entity: 'supplier-payment-methods', path: 'supplier-payment-methods' },
  { entity: 'product-units', path: 'product-units' },
  {
    entity: 'expense-categories',
    path: 'expense-categories?active=true',
    extract: (r) => (r as { items: unknown[] }).items ?? [],
  },
  {
    entity: 'suppliers',
    path: 'suppliers?active=true&pageSize=10000',
    extract: (r) => (r as { items: unknown[] }).items ?? [],
  },
];

/** Fetch and cache one entity from the API. */
export async function syncOneEntity(
  slug: string,
  businessId: string,
  config: RefDataConfig,
): Promise<void> {
  if (!isOnline()) return;

  try {
    const response = await apiFetch<unknown>(`/b/${encodeURIComponent(slug)}/${config.path}`);
    const items = (config.extract ?? defaultExtract)(response);
    await saveReferenceData(businessId, config.entity, items);
  } catch {
    // Best effort: if the fetch fails, the old cache stays.
  }
}

/** Sync all reference data for a business. Called on login and periodically. */
export async function syncAllReferenceData(slug: string, businessId: string): Promise<void> {
  if (!isOnline()) return;

  await Promise.allSettled(
    DEALERSHIP_REF_DATA.map((config) => syncOneEntity(slug, businessId, config)),
  );
}

/** Clear all reference data for a business (e.g. on logout). */
export async function clearReferenceData(businessId?: string): Promise<void> {
  const db = await getOfflineDb();
  if (businessId) {
    const tx = db.transaction(['reference-data', 'sync-meta'], 'readwrite');
    const refStore = tx.objectStore('reference-data');
    const metaStore = tx.objectStore('sync-meta');
    const refIndex = refStore.index('by-business');
    const metaIndex = metaStore.index('by-business');

    let refCursor = await refIndex.openCursor(businessId);
    while (refCursor) {
      await refCursor.delete();
      refCursor = await refCursor.continue();
    }

    let metaCursor = await metaIndex.openCursor(businessId);
    while (metaCursor) {
      await metaCursor.delete();
      metaCursor = await metaCursor.continue();
    }

    await tx.done;
  } else {
    const tx = db.transaction(['reference-data', 'sync-meta'], 'readwrite');
    await Promise.all([
      tx.objectStore('reference-data').clear(),
      tx.objectStore('sync-meta').clear(),
      tx.done,
    ]);
  }
}
