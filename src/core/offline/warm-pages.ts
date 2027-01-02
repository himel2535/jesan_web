/**
 * The pages kept on the device for offline work, per business type. Each is opened once while
 * online (by the service worker, which also keeps the scripts it needs), so a salesman with no
 * signal can still open the business, the forms and the outbox.
 */
const PAGES_BY_TYPE: Record<string, readonly string[]> = {
  dealership: [
    '',
    '/sales',
    '/sales/new',
    '/collections',
    '/collections/new',
    '/deliveries',
    '/deliveries/new',
    '/customers',
    '/products',
    '/outbox',
  ],
};

export function offlinePaths(businesses: readonly { slug: string; type: string }[]): string[] {
  const paths = ['/'];
  for (const business of businesses) {
    for (const page of PAGES_BY_TYPE[business.type] ?? []) {
      paths.push(`/b/${encodeURIComponent(business.slug)}${page}`);
    }
  }
  return paths;
}

/** A page the worker could not keep, and why (HTTP status; 0 = no answer; 'login' = signed out). */
export interface WarmFailure {
  path: string;
  status: number | string;
}

/**
 * Ask the service worker to open and keep these pages. Resolves with the ones it could not keep
 * once it has answered (or after a minute). No worker (or no support): nothing failed.
 */
export async function warmOfflinePages(paths: readonly string[]): Promise<WarmFailure[]> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return [];
  const registration = await navigator.serviceWorker.ready;
  const worker = registration.active;
  if (!worker) return [];
  return new Promise<WarmFailure[]>((resolve) => {
    const finish = (failed: WarmFailure[]) => {
      clearTimeout(timer);
      navigator.serviceWorker.removeEventListener('message', onMessage);
      resolve(failed);
    };
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; failed?: WarmFailure[] } | null;
      if (data?.type === 'sw:warmed') finish(Array.isArray(data.failed) ? data.failed : []);
    };
    const timer = setTimeout(() => finish([]), 60_000);
    navigator.serviceWorker.addEventListener('message', onMessage);
    worker.postMessage({ type: 'warm', paths });
  });
}

/** Of these pages, the ones the service worker does not hold (so not yet safe to open offline). */
export async function missingOfflinePages(paths: readonly string[]): Promise<string[]> {
  if (typeof caches === 'undefined') return [...paths];
  try {
    const names = (await caches.keys()).filter(
      (n) => n.startsWith('jesan-') && n.endsWith('-pages'),
    );
    const held = new Set<string>();
    for (const name of names) {
      for (const request of await (await caches.open(name)).keys()) {
        held.add(new URL(request.url).pathname);
      }
    }
    return paths.filter((path) => !held.has(path));
  } catch {
    return [...paths];
  }
}
