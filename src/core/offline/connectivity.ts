/**
 * Online/offline detection: `navigator.onLine` + events + periodic health check.
 *
 * `navigator.onLine` can lie (a captive portal says "online" but nothing works), so we also
 * ping `/api/v1/health` periodically when the browser thinks it is online. The ping interval
 * is generous (30 s) to avoid wasting data on a metered connection.
 */

import { setKnownOffline } from './online-flag';

const HEALTH_URL = '/api/v1/health';
const HEALTH_INTERVAL_MS = 30_000;
const HEALTH_TIMEOUT_MS = 5_000;

export type ConnectivityListener = (online: boolean) => void;

let listeners: ConnectivityListener[] = [];
let currentOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
let healthTimer: ReturnType<typeof setInterval> | null = null;

function notify(online: boolean) {
  setKnownOffline(!online);
  if (online === currentOnline) return;
  currentOnline = online;
  for (const fn of listeners) fn(online);
}

async function checkHealth(): Promise<void> {
  if (!navigator.onLine) {
    notify(false);
    return;
  }
  try {
    const res = await fetch(HEALTH_URL, {
      method: 'HEAD',
      cache: 'no-store',
      signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS),
    });
    notify(res.ok);
  } catch {
    // Network error or timeout: treat as offline.
    notify(false);
  }
}

function handleOnline() {
  notify(true);
  // Verify with a real request shortly after the browser says "online".
  void checkHealth();
}

function handleOffline() {
  notify(false);
}

function startHealthCheck() {
  if (healthTimer) return;
  healthTimer = setInterval(() => void checkHealth(), HEALTH_INTERVAL_MS);
}

function stopHealthCheck() {
  if (healthTimer) {
    clearInterval(healthTimer);
    healthTimer = null;
  }
}

let swMessageHandler: ((e: MessageEvent) => void) | null = null;
let onSwSync: (() => void) | null = null;

export function setOnSwSync(fn: (() => void) | null): void {
  onSwSync = fn;
}

function handleSwMessage(e: MessageEvent) {
  if (e.data?.type === 'sw:trigger-sync') onSwSync?.();
}

/** Start listening for connectivity changes. Call once at app startup. */
export function startConnectivityMonitor(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  swMessageHandler = handleSwMessage;
  navigator.serviceWorker?.addEventListener('message', swMessageHandler);
  startHealthCheck();
}

/** Stop listening. */
export function stopConnectivityMonitor(): void {
  if (typeof window === 'undefined') return;
  window.removeEventListener('online', handleOnline);
  window.removeEventListener('offline', handleOffline);
  if (swMessageHandler) {
    navigator.serviceWorker?.removeEventListener('message', swMessageHandler);
    swMessageHandler = null;
  }
  stopHealthCheck();
}

/** Register background sync so the SW wakes us when the device reconnects (Android). */
export async function registerBackgroundSync(): Promise<void> {
  try {
    const reg = await navigator.serviceWorker?.ready;
    if (reg && 'sync' in reg) {
      await (
        reg as unknown as { sync: { register: (tag: string) => Promise<void> } }
      ).sync.register('outbox-sync');
    }
  } catch {
    // Background Sync not supported (iOS, some browsers).
  }
}

export function isOnline(): boolean {
  return currentOnline;
}

export function addConnectivityListener(fn: ConnectivityListener): () => void {
  listeners.push(fn);
  return () => {
    listeners = listeners.filter((l) => l !== fn);
  };
}
