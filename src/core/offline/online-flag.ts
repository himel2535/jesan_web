import type { QueryParams } from '@/core/api/client';

/**
 * The two things `apiFetch` needs from the offline layer, kept here so the API client does not
 * import IndexedDB code: whether the device is known to be offline (set by the connectivity
 * monitor) and the reader that answers lists from the device (registered by the offline engine).
 */
let knownOffline = false;

export function setKnownOffline(value: boolean): void {
  knownOffline = value;
}

export function isKnownOffline(): boolean {
  return knownOffline;
}

export type OfflineReader = (path: string, query?: QueryParams) => Promise<unknown>;

let reader: OfflineReader | null = null;

export function setOfflineReader(next: OfflineReader | null): void {
  reader = next;
}

export function getOfflineReader(): OfflineReader | null {
  return reader;
}
