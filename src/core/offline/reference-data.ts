import { getOfflineDb, type ReferenceDataEntry } from './db';
import { apiFetch } from '@/core/api/client';
import { ApiError } from '@/core/api/errors';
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
  raw?: unknown,
): Promise<void> {
  const db = await getOfflineDb();
  await db.put('reference-data', {
    key: cacheKey(businessId, entity),
    entity,
    businessId,
    data,
    raw,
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
  /** API path relative to the business base, e.g. 'customers?active=true'. */
  path: string;
  /**
   * A list the API cuts into pages of a fixed size (it ignores `pageSize`): every page is fetched
   * and the items kept together, so a picker can search them with no network.
   */
  paged?: boolean;
}

const PAGE_FETCH_CONCURRENCY = 4;
/** A safety stop for a runaway `total`; the biggest business has a few thousand customers. */
const MAX_PAGES = 1000;

const SLUG_ENTITY = 'slug';

/** The business id a slug belongs to, for the offline reader (the URL only has the slug). */
export async function businessIdOfSlug(slug: string): Promise<string | null> {
  try {
    const db = await getOfflineDb();
    return (await db.get('sync-meta', `slug:${slug}`))?.businessId ?? null;
  } catch {
    return null;
  }
}

async function rememberSlug(slug: string, businessId: string): Promise<void> {
  const db = await getOfflineDb();
  await db.put('sync-meta', {
    key: `slug:${slug}`,
    entity: SLUG_ENTITY,
    businessId,
    lastSyncAt: new Date().toISOString(),
  });
}

/** The reference data every dealership business caches for offline. */
export const DEALERSHIP_REF_DATA: RefDataConfig[] = [
  { entity: 'customers', path: 'customers?active=true&sort=name', paged: true },
  { entity: 'products', path: 'products?active=true&sort=name', paged: true },
  { entity: 'suppliers', path: 'suppliers?active=true&sort=name', paged: true },
  { entity: 'collection-methods', path: 'collection-methods' },
  { entity: 'supplier-payment-methods', path: 'supplier-payment-methods' },
  { entity: 'product-units', path: 'product-units' },
  // Which account a bKash, bank or cheque collection goes through (chosen in the form).
  { entity: 'payment-accounts', path: 'payment-accounts' },
  { entity: 'expense-categories', path: 'expense-categories?active=true' },
];

interface PageOf {
  items?: unknown[];
  total?: number;
  pageSize?: number;
}

function pagePath(path: string, page: number): string {
  return `${path}${path.includes('?') ? '&' : '?'}page=${page}`;
}

async function fetchAllPages(base: string, path: string, maxPages = MAX_PAGES): Promise<unknown[]> {
  const first = await apiFetch<PageOf>(pagePath(`${base}/${path}`, 1));
  const items = [...(first.items ?? [])];
  const size = first.pageSize || items.length || 10;
  const pages = Math.min(Math.ceil((first.total ?? items.length) / size), maxPages);
  const rest = Array.from({ length: Math.max(pages - 1, 0) }, (_, i) => i + 2);
  const results = new Map<number, unknown[]>();
  const queue = [...rest];
  await Promise.all(
    Array.from({ length: PAGE_FETCH_CONCURRENCY }, async () => {
      for (let page = queue.shift(); page !== undefined; page = queue.shift()) {
        const got = await apiFetch<PageOf>(pagePath(`${base}/${path}`, page));
        results.set(page, got.items ?? []);
      }
    }),
  );
  for (const page of rest) items.push(...(results.get(page) ?? []));
  return items;
}

const running = new Map<string, { again: boolean; done: Promise<boolean> }>();

/**
 * One fetch of a kind at a time. A request that comes while one is running is not started beside
 * it (they would fight over the same copy and double the load): it asks for one more run after
 * this one, so a change made in the meantime is still picked up.
 */
function oneAtATime(key: string, run: () => Promise<boolean>): Promise<boolean> {
  const live = running.get(key);
  if (live) {
    live.again = true;
    return live.done;
  }
  const state = { again: false, done: Promise.resolve(false) };
  state.done = (async () => {
    try {
      let ok = await run();
      while (state.again) {
        state.again = false;
        ok = await run();
      }
      return ok;
    } finally {
      running.delete(key);
    }
  })();
  running.set(key, state);
  return state.done;
}

/**
 * Fetch and cache one entity from the API. `false` only when it should be tried again (network,
 * timeout or a server fault); a refusal such as "no permission" will not change by retrying.
 */
export function syncOneEntity(
  slug: string,
  businessId: string,
  config: RefDataConfig,
): Promise<boolean> {
  return oneAtATime(`${businessId}:${config.entity}`, () =>
    fetchOneEntity(slug, businessId, config),
  );
}

async function fetchOneEntity(
  slug: string,
  businessId: string,
  config: RefDataConfig,
): Promise<boolean> {
  if (!isOnline()) return false;

  try {
    const base = `/b/${encodeURIComponent(slug)}`;
    if (config.paged) {
      await saveReferenceData(businessId, config.entity, await fetchAllPages(base, config.path));
    } else {
      const raw = await apiFetch<unknown>(`${base}/${config.path}`);
      await saveReferenceData(businessId, config.entity, defaultItems(raw), raw);
    }
    await rememberSlug(slug, businessId);
    return true;
  } catch (error) {
    // Best effort: if the fetch fails, the old cache stays.
    return error instanceof ApiError && error.isClientError;
  }
}

function defaultItems(response: unknown): unknown[] {
  if (Array.isArray(response)) return response;
  const items = (response as { items?: unknown } | null)?.items;
  return Array.isArray(items) ? items : [];
}

/** At most this many open orders are kept (newest first): each one is a request of its own. */
export const MAX_OPEN_ORDERS = 500;
const OPEN_ORDERS = 'orders';
const ORDER_DETAILS = 'order-details';

interface OrderRow {
  id: string;
  totalQuantity?: string;
  deliveredQuantity?: string;
  totalAmount?: string;
}

/** The same order, unchanged: its kept detail is still right, so it is not fetched again. */
function sameOrder(a: OrderRow, b: OrderRow): boolean {
  return (
    a.totalQuantity === b.totalQuantity &&
    a.deliveredQuantity === b.deliveredQuantity &&
    a.totalAmount === b.totalAmount
  );
}

/**
 * Keep the open orders and their lines, so a delivery can be written and a collection can name an
 * order with no connection. Only orders whose figures changed are fetched again.
 */
export function syncOpenOrders(slug: string, businessId: string): Promise<boolean> {
  return oneAtATime(`${businessId}:${OPEN_ORDERS}`, () => fetchOpenOrders(slug, businessId));
}

async function fetchOpenOrders(slug: string, businessId: string): Promise<boolean> {
  if (!isOnline()) return false;
  try {
    const base = `/b/${encodeURIComponent(slug)}`;
    const rows = (await fetchAllPages(
      base,
      'orders?status=open',
      Math.ceil(MAX_OPEN_ORDERS / 10),
    )) as OrderRow[];
    const list = rows.slice(0, MAX_OPEN_ORDERS);

    const kept = new Map(
      (((await getCachedReferenceData(businessId, ORDER_DETAILS))?.data ?? []) as OrderRow[]).map(
        (o) => [o.id, o],
      ),
    );
    const details = new Map<string, unknown>();
    const queue = list.filter((row) => {
      const had = kept.get(row.id);
      if (had && sameOrder(had, row)) details.set(row.id, had);
      return !details.has(row.id);
    });
    await Promise.all(
      Array.from({ length: PAGE_FETCH_CONCURRENCY }, async () => {
        for (let row = queue.shift(); row; row = queue.shift()) {
          details.set(
            row.id,
            await apiFetch<unknown>(`${base}/orders/${encodeURIComponent(row.id)}`),
          );
        }
      }),
    );
    await saveReferenceData(businessId, ORDER_DETAILS, [...details.values()]);
    await saveReferenceData(businessId, OPEN_ORDERS, list);
    await rememberSlug(slug, businessId);
    return true;
  } catch (error) {
    return error instanceof ApiError && error.isClientError;
  }
}

/**
 * A page of one kept record of each kind (an order, a customer, a product, a supplier). The worker
 * keeps the first of each as the template that opens every other record of its kind offline.
 */
export async function sampleRecordPaths(slug: string, businessId: string): Promise<string[]> {
  const base = `/b/${encodeURIComponent(slug)}`;
  const first = async (entity: string): Promise<string | undefined> => {
    const rows = (await getCachedReferenceData(businessId, entity))?.data as
      { id?: string }[] | undefined;
    return rows?.find((r) => r.id)?.id;
  };
  const kinds: [string, string][] = [
    ['orders', 'sales'],
    ['customers', 'customers'],
    ['products', 'products'],
    ['suppliers', 'suppliers'],
  ];
  const ids = await Promise.all(kinds.map(([entity]) => first(entity)));
  return kinds.flatMap(([, route], i) =>
    ids[i] ? [`${base}/${route}/${encodeURIComponent(ids[i]!)}`] : [],
  );
}

/** Sync all reference data for a business. `true` when nothing is left that a retry could fetch. */
export async function syncAllReferenceData(slug: string, businessId: string): Promise<boolean> {
  if (!isOnline()) return false;

  const results = await Promise.all([
    ...DEALERSHIP_REF_DATA.map((config) => syncOneEntity(slug, businessId, config)),
    syncOpenOrders(slug, businessId),
  ]);
  return results.every(Boolean);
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
