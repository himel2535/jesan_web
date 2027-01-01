'use client';

import { createContext, createElement, useContext, type ReactNode } from 'react';

export interface MismatchAlertEntry {
  type: string;
  slug: string;
  businessId: string;
  mismatch: Record<string, { device: string; server: string }> | null;
}

export interface OfflineContextValue {
  isOnline: boolean;
  pendingCount: number;
  rejectedCount: number;
  triggerSync: () => void;
  refreshCounts: () => Promise<void>;
  mismatchAlert: MismatchAlertEntry | null;
  dismissMismatch: () => void;
}

export const OFFLINE_FALLBACK: OfflineContextValue = {
  isOnline: true,
  pendingCount: 0,
  rejectedCount: 0,
  triggerSync: () => {},
  refreshCounts: () => Promise.resolve(),
  mismatchAlert: null,
  dismissMismatch: () => {},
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
