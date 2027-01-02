import { QueryClient } from '@tanstack/react-query';
import { isKnownOffline } from '@/core/offline/online-flag';
import { ApiError } from './errors';

export const DEFAULT_STALE_TIME_MS = 30_000;

/** Statuses a sleeping or restarting backend returns while it comes up. */
const WAKING_STATUSES = new Set([502, 503, 504]);

/** True while the error only means "the server is not up yet", not "the request is wrong". */
export function isWakingError(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  return error.kind !== 'http' || WAKING_STATUSES.has(error.status);
}

/**
 * How often a failed read is sent again:
 * - a cancelled request (not an ApiError) is never retried;
 * - 4xx never, the same request would fail the same way;
 * - a server that is only waking up (network, timeout, 502/503/504) up to three times, because a
 *   free Render instance needs a few seconds to answer its first request;
 * - any other 5xx once, as before;
 * - nothing while the device knows it has no connection: waiting would not bring the server.
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  if (error.isClientError) return false;
  if (isKnownOffline()) return false;
  return failureCount < (isWakingError(error) ? 3 : 1);
}

/** Growing gaps between those attempts: 1s, 2s, 4s (capped at 8s). */
export function retryDelay(failureCount: number): number {
  return Math.min(1000 * 2 ** failureCount, 8000);
}

export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: DEFAULT_STALE_TIME_MS,
        refetchOnWindowFocus: false,
        retry: shouldRetry,
        retryDelay,
        // Offline, a request still runs (the device answers what it can, see `readOffline`)
        // instead of waiting for the network to come back.
        networkMode: 'always',
      },
      mutations: { retry: false, networkMode: 'always' },
    },
  });
}
