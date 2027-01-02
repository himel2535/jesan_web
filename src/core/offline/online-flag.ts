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

/**
 * A write (POST/PATCH…) the API accepted, told to the offline layer so the copy of the lists kept
 * on the device can follow it. Here, not in the engine, so the API client imports no IndexedDB code.
 */
let writeListener: ((path: string) => void) | null = null;

export function setWriteListener(next: ((path: string) => void) | null): void {
  writeListener = next;
}

export function notifyWrite(path: string): void {
  writeListener?.(path);
}
