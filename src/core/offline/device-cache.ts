import { clearReferenceData } from './reference-data';

/**
 * What a signed-out device must not keep: the saved pages and answers of the service worker and
 * the reference lists. The outbox stays: work saved offline but not yet sent is not lost by
 * signing out; it is sent when its owner signs in again.
 */
export async function clearDeviceCaches(): Promise<void> {
  await clearReferenceData().catch(() => undefined);
  if (typeof caches === 'undefined') return;
  const keys = await caches.keys();
  await Promise.all(keys.filter((k) => k.startsWith('jesan-')).map((k) => caches.delete(k)));
}
