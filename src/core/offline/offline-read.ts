import type { QueryParams } from '@/core/api/client';
import { getCachedReferenceData, businessIdOfSlug } from './reference-data';

/**
 * Answers a GET from the reference data kept on this device when the network is gone. It returns
 * `undefined` for anything it cannot answer exactly (a filter it does not know, another list),
 * so the caller shows the real error rather than a wrong list.
 */

const PAGE_SIZE = 10;

/** Lists the API cuts into pages; these query keys are the only ones answered here. */
const PAGED = new Set(['customers', 'products', 'suppliers']);
const PAGED_QUERY_KEYS = new Set(['search', 'active', 'page', 'pageSize', 'sort']);
/** Small lists returned whole, exactly as the API sent them. */
const WHOLE = new Set([
  'collection-methods',
  'supplier-payment-methods',
  'product-units',
  'payment-accounts',
]);
const SEARCH_FIELDS = ['nameEn', 'nameBn', 'code', 'phone'] as const;

interface Row {
  isActive?: boolean;
  nameEn?: string | null;
  [key: string]: unknown;
}

function splitPath(path: string): {
  slug: string;
  resource: string;
  id?: string;
  query: QueryParams;
} | null {
  const [pathname = '', queryString = ''] = path.split('?');
  const match = /^\/?b\/([^/]+)\/([^/]+)(?:\/([^/]+))?$/.exec(pathname);
  if (!match) return null;
  const query: QueryParams = {};
  new URLSearchParams(queryString).forEach((value, key) => {
    query[key] = value;
  });
  return {
    slug: decodeURIComponent(match[1]!),
    resource: match[2]!,
    id: match[3] ? decodeURIComponent(match[3]) : undefined,
    query,
  };
}

function matches(row: Row, needle: string): boolean {
  return SEARCH_FIELDS.some((field) => {
    const value = row[field];
    return typeof value === 'string' && value.toLowerCase().includes(needle);
  });
}

function pageOf(rows: Row[], query: QueryParams) {
  const search = String(query.search ?? '')
    .trim()
    .toLowerCase();
  const active = String(query.active ?? 'true');
  let list = rows.filter((row) => {
    if (active === 'true' && row.isActive === false) return false;
    if (active === 'false' && row.isActive !== false) return false;
    return !search || matches(row, search);
  });
  list = [...list].sort((a, b) => String(a.nameEn ?? '').localeCompare(String(b.nameEn ?? '')));
  const page = Math.max(Number(query.page ?? 1) || 1, 1);
  return {
    items: list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    page,
    pageSize: PAGE_SIZE,
    total: list.length,
  };
}

/** Open orders: a list by customer, or one order with its lines; nothing else is known here. */
async function readOrders(
  businessId: string,
  id: string | undefined,
  query: QueryParams,
): Promise<unknown> {
  if (id) {
    const details = await getCachedReferenceData(businessId, 'order-details');
    return (details?.data as { id?: string }[] | undefined)?.find((o) => o.id === id);
  }
  if (Object.keys(query).some((key) => !['status', 'customerId', 'page'].includes(key))) {
    return undefined;
  }
  if (query.status !== 'open') return undefined;
  const entry = await getCachedReferenceData(businessId, 'orders');
  if (!entry) return undefined;
  const customerId = query.customerId === undefined ? null : String(query.customerId);
  const list = (entry.data as { customer?: { id?: string } }[]).filter(
    (o) => customerId === null || o.customer?.id === customerId,
  );
  const page = Math.max(Number(query.page ?? 1) || 1, 1);
  return {
    items: list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    page,
    pageSize: PAGE_SIZE,
    total: list.length,
  };
}

export async function readOffline<T>(
  path: string,
  extraQuery?: QueryParams,
): Promise<T | undefined> {
  const parsed = splitPath(path);
  if (!parsed) return undefined;
  const query: QueryParams = { ...parsed.query, ...extraQuery };

  if (parsed.resource === 'orders') {
    const businessId = await businessIdOfSlug(parsed.slug);
    return businessId
      ? ((await readOrders(businessId, parsed.id, query)) as T | undefined)
      : undefined;
  }
  if (parsed.id) {
    // One customer (the collection form opens from a customer id): the same row the list kept.
    if (parsed.resource !== 'customers' || Object.keys(query).length > 0) return undefined;
    const businessId = await businessIdOfSlug(parsed.slug);
    const entry = businessId ? await getCachedReferenceData(businessId, 'customers') : null;
    return (entry?.data as { id?: string }[] | undefined)?.find((c) => c.id === parsed.id) as
      T | undefined;
  }

  const paged = PAGED.has(parsed.resource);
  if (!paged && !WHOLE.has(parsed.resource) && parsed.resource !== 'expense-categories') {
    return undefined;
  }
  if (paged) {
    if (Object.keys(query).some((key) => !PAGED_QUERY_KEYS.has(key))) return undefined;
    if (query.sort !== undefined && query.sort !== 'name') return undefined;
  }

  const businessId = await businessIdOfSlug(parsed.slug);
  if (!businessId) return undefined;
  const entry = await getCachedReferenceData(businessId, parsed.resource);
  if (!entry) return undefined;

  if (paged) return pageOf(entry.data as Row[], query) as T;
  if (parsed.resource === 'expense-categories') {
    const active = query.active === undefined ? 'all' : String(query.active);
    const items = (entry.data as Row[]).filter(
      (row) => active !== 'true' || row.isActive !== false,
    );
    return { items } as T;
  }
  return (entry.raw ?? { items: entry.data }) as T;
}
