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

/** Ask the service worker to open and keep these pages. No worker (or no support): nothing. */
export async function warmOfflinePages(paths: readonly string[]): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  const registration = await navigator.serviceWorker.ready;
  registration.active?.postMessage({ type: 'warm', paths });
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
