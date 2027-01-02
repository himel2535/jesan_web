'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/core/auth/session-context';
import { readOffline } from './offline-read';
import { setOfflineReader } from './online-flag';
import { syncAllReferenceData } from './reference-data';
import { missingOfflinePages, offlinePaths, warmOfflinePages } from './warm-pages';
import {
  addConnectivityListener,
  isOnline as checkIsOnline,
  registerBackgroundSync,
  setOnSwSync,
  startConnectivityMonitor,
  stopConnectivityMonitor,
} from './connectivity';
import {
  startSyncEngine,
  stopSyncEngine,
  setSyncCallbacks,
  setSyncUser,
  triggerSync,
} from './sync-engine';
import { pendingCount as getPendingCount, rejectedCount as getRejectedCount } from './outbox';
import { clearOtherUserData } from './db';
import type { OutboxEntry } from './db';
import type { OfflineContextValue } from './offline-context';

/** Quiet period after the page loads, so the warm-up never competes with what the user opened. */
const WARM_DELAY_MS = 4_000;
/** The end-to-end tests shorten the quiet period through this key (localStorage, no secret). */
const WARM_DELAY_KEY = 'jesan.offline.warmDelayMs';
/** Pages and lists are kept fresh at most this often. */
const WARM_EVERY_MS = 30 * 60 * 1000;
const WARMED_AT_KEY = 'jesan.offline.warmedAt';

const SYNC_REFRESH_MAP: Record<string, readonly string[]> = {
  order: ['orders', 'salesSummary', 'customers'],
  collection: [
    'collections',
    'collectionsSummary',
    'reportsCollections',
    'customers',
    'ledger',
    'accountsSummary',
    'accountsLedger',
    'reportsCombined',
    'dashboardKpis',
    'dashboardFinance',
    'dashboardMonthly',
    'dashboardCashbook',
    'paymentAccounts',
  ],
  delivery: [
    'deliveries',
    'orders',
    'salesSummary',
    'stock',
    'customers',
    'collections',
    'ledger',
    'accountsSummary',
    'reportsSales',
    'reportsCombined',
    'fundPosition',
    'dashboardKpis',
    'dashboardFinance',
    'dashboardMonthly',
  ],
  purchase: [
    'purchases',
    'purchasesSummary',
    'stock',
    'products',
    'suppliers',
    'supplierLedger',
    'reportsPurchases',
    'reportsCombined',
    'dashboardKpis',
    'dashboardFinance',
    'dashboardMonthly',
    'paymentAccounts',
  ],
  expense: [
    'expenses',
    'cashBook',
    'reportsExpenses',
    'reportsCombined',
    'dashboardFinance',
    'dashboardCashbook',
    'paymentAccounts',
  ],
  'supplier-payment': [
    'supplierPayments',
    'suppliers',
    'supplierLedger',
    'dashboardFinance',
    'paymentAccounts',
  ],
};

async function loadCounts(userId: string): Promise<{ pending: number; rejected: number }> {
  try {
    const [p, r] = await Promise.all([getPendingCount(userId), getRejectedCount(userId)]);
    return { pending: p, rejected: r };
  } catch {
    return { pending: 0, rejected: 0 };
  }
}

export function OfflineEngine({ onValue }: { onValue: (v: OfflineContextValue) => void }) {
  const { user, businesses } = useSession();
  const queryClient = useQueryClient();
  const [online, setOnline] = useState(checkIsOnline);
  const [pending, setPending] = useState(0);
  const [rejected, setRejected] = useState(0);
  const [mismatchAlert, setMismatchAlert] = useState<OutboxEntry | null>(null);

  const refreshCounts = useCallback(async () => {
    const c = await loadCounts(user.id);
    setPending(c.pending);
    setRejected(c.rejected);
  }, [user.id]);

  useEffect(() => {
    void clearOtherUserData(user.id);
    setOfflineReader(readOffline);
    setSyncUser(user.id);

    startConnectivityMonitor();
    const removeListener = addConnectivityListener((isNowOnline) => {
      setOnline(isNowOnline);
      if (isNowOnline) triggerSync();
    });
    setOnSwSync(() => triggerSync());
    void registerBackgroundSync();

    setSyncCallbacks({
      onSynced: (entry) => {
        const entities = SYNC_REFRESH_MAP[entry.type] ?? [];
        for (const entity of entities) {
          void queryClient.invalidateQueries({
            predicate: (query) => {
              const key = query.queryKey;
              return (
                Array.isArray(key) &&
                typeof key[0] === 'string' &&
                key[1] === entry.businessId &&
                key[2] === entity
              );
            },
          });
        }
        void loadCounts(user.id).then((c) => {
          setPending(c.pending);
          setRejected(c.rejected);
        });
      },
      onRejected: () => {
        void loadCounts(user.id).then((c) => {
          setPending(c.pending);
          setRejected(c.rejected);
        });
      },
      onMismatch: (entry) => {
        setMismatchAlert(entry);
        void loadCounts(user.id).then((c) => {
          setPending(c.pending);
          setRejected(c.rejected);
        });
      },
    });

    startSyncEngine();

    loadCounts(user.id).then(
      (c) => {
        setPending(c.pending);
        setRejected(c.rejected);
      },
      () => {},
    );

    return () => {
      stopConnectivityMonitor();
      stopSyncEngine();
      setSyncUser(null);
      setOfflineReader(null);
      setOnSwSync(null);
      removeListener();
    };
  }, [user.id, queryClient]);

  // Once the page has settled and there is a connection: keep the pages and lists of every
  // business the user can open, so the whole app opens offline (DECISIONS.md, PWA offline).
  useEffect(() => {
    if (!online) return;
    const wait = Number(localStorage.getItem(WARM_DELAY_KEY) ?? WARM_DELAY_MS);
    const timer = setTimeout(() => {
      const paths = offlinePaths(businesses);
      void (async () => {
        // Kept recently AND every page really held: nothing to do. A saved time alone is not
        // enough, the worker's copies can be missing (cleared, or a new version of the worker).
        const last = Number(localStorage.getItem(WARMED_AT_KEY) ?? 0);
        const fresh = Date.now() - last < WARM_EVERY_MS;
        if (fresh && (await missingOfflinePages(paths)).length === 0) return;

        void warmOfflinePages(paths).catch(() => undefined);
        // The time is kept only when every list arrived: a page change in the middle would
        // otherwise leave them half fetched and not try again for half an hour.
        const offlineBusinesses = businesses.filter((b) => offlinePaths([b]).length > 1);
        const done = await Promise.all(
          offlineBusinesses.map((b) => syncAllReferenceData(b.slug, b.id)),
        );
        if (done.every(Boolean)) localStorage.setItem(WARMED_AT_KEY, String(Date.now()));
      })();
    }, wait);
    return () => clearTimeout(timer);
  }, [online, businesses]);

  const dismissMismatch = useCallback(() => setMismatchAlert(null), []);

  const value = useMemo<OfflineContextValue>(
    () => ({
      isOnline: online,
      pendingCount: pending,
      rejectedCount: rejected,
      triggerSync,
      refreshCounts,
      mismatchAlert,
      dismissMismatch,
    }),
    [online, pending, rejected, refreshCounts, mismatchAlert, dismissMismatch],
  );

  useEffect(() => {
    onValue(value);
  }, [value, onValue]);

  return null;
}
