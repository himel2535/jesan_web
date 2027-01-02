import { BROWSER_API_BASE } from './config';
import { getOfflineReader, isKnownOffline, notifyWrite } from '@/core/offline/online-flag';
import { ApiError, apiErrorFromResponse } from './errors';

/**
 * A healthy jesan-api answers in milliseconds; this budget exists for the free Render instance,
 * which takes several seconds to answer the first request after it has gone to sleep. Three
 * seconds would time out every one of those, making the query retries pointless (DECISIONS.md).
 */
export const DEFAULT_TIMEOUT_MS = 10_000;

/** Refresh endpoint of jesan-api (docs/API.md §3): refresh cookie in, two new cookies out. */
export const AUTH_REFRESH_PATH = '/auth/refresh';

export type QueryParams = Record<string, string | number | boolean | null | undefined>;

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Plain objects are sent as JSON; FormData is sent as-is. */
  body?: unknown;
  query?: QueryParams;
  headers?: HeadersInit;
  /** Caller cancellation, e.g. TanStack Query's signal. */
  signal?: AbortSignal;
  timeoutMs?: number;
  /** Skip the automatic refresh-and-retry on 401. */
  skipAuthRefresh?: boolean;
}

let refreshInFlight: Promise<boolean> | null = null;
let onAuthFailure: (() => void) | null = null;

/** Called when the session is over (refresh and retry both failed): sends the user to /login. */
export function setAuthFailureHandler(handler: (() => void) | null): void {
  onAuthFailure = handler;
}

/** `?a=1&b=2` for the set values of `query`, or an empty string. */
export function queryString(query?: QueryParams): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export function buildUrl(path: string, query?: QueryParams): string {
  const url = `${BROWSER_API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
  return `${url}${queryString(query)}`;
}

/**
 * How a read reaches the API. Query factories take one so the same query (same key, same path)
 * can be fetched by the browser (`apiFetch`) or prefetched on the server (`serverGetter`).
 */
export type ApiGetter = <T>(
  path: string,
  options: { query?: QueryParams; signal?: AbortSignal },
) => Promise<T>;

async function send(path: string, options: ApiRequestOptions): Promise<Response> {
  const { method = 'GET', body, query, headers, signal, timeoutMs = DEFAULT_TIMEOUT_MS } = options;
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const combined = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;

  const finalHeaders = new Headers(headers);
  finalHeaders.set('Accept', 'application/json');
  let payload: BodyInit | undefined;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    finalHeaders.set('Content-Type', 'application/json');
    payload = JSON.stringify(body);
  }

  try {
    return await fetch(buildUrl(path, query), {
      method,
      headers: finalHeaders,
      body: payload,
      credentials: 'include',
      signal: combined,
    });
  } catch (cause) {
    // A cancellation by the caller is not an API error: let it propagate unchanged.
    if (signal?.aborted) throw cause;
    if (timeoutSignal.aborted) {
      throw new ApiError({
        kind: 'timeout',
        status: 0,
        code: 'TIMEOUT',
        message: `Request timed out after ${timeoutMs} ms`,
      });
    }
    throw new ApiError({
      kind: 'network',
      status: 0,
      code: 'NETWORK',
      message: 'Network error: the server could not be reached',
      details: cause,
    });
  }
}

async function readBody(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** One refresh at a time: concurrent 401s share the same refresh request. */
function refreshSession(): Promise<boolean> {
  refreshInFlight ??= send(AUTH_REFRESH_PATH, { method: 'POST', skipAuthRefresh: true })
    .then((res) => res.ok)
    .catch(() => false)
    .finally(() => {
      refreshInFlight = null;
    });
  return refreshInFlight;
}

/** A 401 from these means "wrong login" or "session over", never "refresh and retry" (§3). */
const NO_REFRESH_PATHS = ['/auth/login', '/auth/refresh', '/auth/logout'];

function skipsRefresh(path: string): boolean {
  const normalized = path.replace(/^\/?/, '/').split('?')[0] ?? '';
  return NO_REFRESH_PATHS.includes(normalized);
}

/**
 * On 401 (docs/API.md §3): one shared refresh, then the request is sent once more — even when the
 * refresh failed, because another tab may have refreshed a moment earlier and the browser already
 * holds the new cookie. A second 401 means the session is over: the auth-failure handler runs.
 */
async function sendSignedIn(path: string, options: ApiRequestOptions): Promise<Response> {
  let response = await send(path, options);

  if (response.status === 401 && !options.skipAuthRefresh && !skipsRefresh(path)) {
    await refreshSession();
    response = await send(path, options);
    if (response.status === 401) onAuthFailure?.();
  }
  return response;
}

async function errorOf(response: Response): Promise<ApiError> {
  return apiErrorFromResponse(response.status, await readBody(response), response.headers);
}

/** fetch-based API call: cookies included, a timeout, one normalized error type (ApiError). */
export async function apiFetch<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const isGet = (options.method ?? 'GET') === 'GET';
  // No network: the lists a form needs (customers, products, …) are kept on the device, so a
  // device that knows it is offline asks them first instead of waiting for a request to fail.
  if (isGet && isKnownOffline()) {
    const local = await readFromDevice<T>(path, options.query);
    if (local !== undefined) return local;
  }
  let response: Response;
  try {
    response = await sendSignedIn(path, options);
  } catch (error) {
    if (isGet && error instanceof ApiError && error.kind !== 'http') {
      const local = await readFromDevice<T>(path, options.query);
      if (local !== undefined) return local;
    }
    throw error;
  }
  if (!response.ok) throw await errorOf(response);
  if (!isGet) notifyWrite(path);
  return (await readBody(response)) as T;
}

async function readFromDevice<T>(path: string, query?: QueryParams): Promise<T | undefined> {
  const reader = getOfflineReader();
  if (!reader) return undefined;
  return (await reader(path, query).catch(() => undefined)) as T | undefined;
}

export interface DownloadedFile {
  blob: Blob;
  /** As the API named it, or null when it did not. */
  name: string | null;
}

/** A file from the API. Give it a `timeoutMs` that fits the whole download, not only the start. */
export async function apiDownload(
  path: string,
  options: ApiRequestOptions,
): Promise<DownloadedFile> {
  const response = await sendSignedIn(path, options);
  if (!response.ok) throw await errorOf(response);
  try {
    const name = /filename="([^"]+)"/.exec(response.headers.get('content-disposition') ?? '')?.[1];
    return { blob: await response.blob(), name: name ?? null };
  } catch (cause) {
    if (options.signal?.aborted) throw cause;
    // The API breaks the connection when it cannot finish a file: never keep half of one.
    throw new ApiError({
      kind: 'network',
      status: 0,
      code: 'NETWORK',
      message: 'The download was cut off',
      details: cause,
    });
  }
}
