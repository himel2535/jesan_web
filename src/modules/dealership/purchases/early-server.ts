import { headers } from 'next/headers';
import { queryString } from '@/core/api/client';
import { serverApiGet } from '@/core/api/server';
import type { Page } from '../master-data/types';
import { parsePurchaseFilters, purchaseListQuery } from './filters';
import type { PurchaseSummary, PurchaseSummaryWindows } from './types';

/** What the server already asked for while the page was being sent (`core/api/early.ts`). */
export interface EarlyPurchases {
  summary: Promise<PurchaseSummaryWindows | null>;
  /** The filters `list` was asked with. */
  listQuery: Record<string, string | number>;
  list: Promise<Page<PurchaseSummary> | null>;
}

/** After this the browser asks instead; it retries, and can say that the server is waking up. */
const EARLY_TIMEOUT_MS = 5000;

const early = <T>(path: string): Promise<T | null> =>
  serverApiGet<T>(path, EARLY_TIMEOUT_MS).catch(() => null);

/**
 * Asks for the cards and the list as soon as the page is requested, beside the session check, and
 * waits for neither. Only when the browser opens the page afresh: on a click inside the app its
 * own cache may already hold both, and its JavaScript is there to ask.
 */
export async function startPurchases(
  slug: string,
  searchParams: Promise<Record<string, string | string[] | undefined>>,
): Promise<EarlyPurchases | undefined> {
  const [head, search] = await Promise.all([headers(), searchParams]);
  if (head.get('sec-fetch-dest') !== 'document') return undefined;
  const params = {
    get: (key: string) => [search[key]].flat()[0] ?? null,
  };
  const listQuery = purchaseListQuery(parsePurchaseFilters(params));
  const base = `/b/${encodeURIComponent(slug)}/purchases`;
  return {
    summary: early(`${base}/summary/windows`),
    listQuery,
    list: early(`${base}${queryString(listQuery)}`),
  };
}
