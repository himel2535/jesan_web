'use client';

import { createContext, createElement, useContext, type ReactNode } from 'react';

export interface MismatchAlertEntry {
  type: string;
  slug: string;
  businessId: string;
  mismatch: Record<string, { device: string; server: string }> | null;
}

/**
 * Is this device ready to work with no connection? `preparing` while the pages and lists are being
 * kept, `incomplete` when some could not be (with which), `ready` when all are held.
 */
export interface OfflineReadiness {
  state: 'unknown' | 'preparing' | 'incomplete' | 'ready';
  /** The pages still missing (path and, when the worker said, why). */
  missing: readonly { path: string; status?: number | string }[];
  /** True for a few seconds after the device became ready, to say so once. */
  justReady: boolean;
}

export const READINESS_UNKNOWN: OfflineReadiness = {
  state: 'unknown',
  missing: [],
  justReady: false,
};

export interface OfflineContextValue {
  isOnline: boolean;
  pendingCount: number;
  rejectedCount: number;
  triggerSync: () => void;
  refreshCounts: () => Promise<void>;
  mismatchAlert: MismatchAlertEntry | null;
  dismissMismatch: () => void;
  readiness: OfflineReadiness;
  /** Keep the pages and lists again now (the "Save again" button). */
  prepare: () => void;
}

export const OFFLINE_FALLBACK: OfflineContextValue = {
  isOnline: true,
  pendingCount: 0,
  rejectedCount: 0,
  triggerSync: () => {},
  refreshCounts: () => Promise.resolve(),
  mismatchAlert: null,
  dismissMismatch: () => {},
  readiness: READINESS_UNKNOWN,
  prepare: () => {},
};

export const OfflineContext = createContext<OfflineContextValue | null>(null);

export function OfflineFallbackProvider({ children }: { children: ReactNode }) {
  return createElement(OfflineContext.Provider, { value: OFFLINE_FALLBACK }, children);
}

export function useOffline(): OfflineContextValue {
  return useContext(OfflineContext) ?? OFFLINE_FALLBACK;
}

export function useIsOnline(): boolean {
  return useOffline().isOnline;
}
