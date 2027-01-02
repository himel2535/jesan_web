'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/core/auth/session-context';
import { readOffline } from './offline-read';
import { setOfflineReader, setWriteListener } from './online-flag';
import {
  DEALERSHIP_REF_DATA,
  sampleRecordPaths,
  syncAllReferenceData,
  syncOneEntity,
  syncOpenOrders,
} from './reference-data';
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
import {
  READINESS_UNKNOWN,
  type OfflineContextValue,
  type OfflineReadiness,
} from './offline-context';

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

  const keepInStepRef = useRef<(slug: string, resource: string) => void>(() => {});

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
        if (entry.type === 'order' || entry.type === 'delivery') {
          keepInStepRef.current(entry.slug, 'orders');
        }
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

  // Keep the pages and lists of every business the user can open, so the whole app opens offline
  // (DECISIONS.md, PWA offline). `prepare` is also what the "Save again" button runs.
  const [readiness, setReadiness] = useState<OfflineReadiness>(READINESS_UNKNOWN);
  const preparing = useRef(false);

  const prepare = useCallback(
    async (force: boolean): Promise<boolean> => {
      if (preparing.current || !checkIsOnline()) return true;
      const paths = offlinePaths(businesses);
      // Kept recently AND every page really held: nothing to do. A saved time alone is not
      // enough, the worker's copies can be missing (cleared, or a new version of the worker).
      const last = Number(localStorage.getItem(WARMED_AT_KEY) ?? 0);
      const fresh = Date.now() - last < WARM_EVERY_MS;
      let missing = await missingOfflinePages(paths);
      if (!force && fresh && missing.length === 0) {
        setReadiness((r) => (r.state === 'ready' ? r : { ...r, state: 'ready', missing: [] }));
        return true;
      }

      preparing.current = true;
      setReadiness({ state: 'preparing', missing: [], justReady: false });
      try {
        const offlineBusinesses = businesses.filter((b) => offlinePaths([b]).length > 1);
        const [failures, ...lists] = await Promise.all([
          warmOfflinePages(paths).catch(() => []),
          ...offlineBusinesses.map((b) => syncAllReferenceData(b.slug, b.id)),
        ]);
        // One record page of each kind, kept as the template for every other record's page.
        const samples = (
          await Promise.all(offlineBusinesses.map((b) => sampleRecordPaths(b.slug, b.id)))
        ).flat();
        if (samples.length > 0) await warmOfflinePages(samples).catch(() => []);
        missing = await missingOfflinePages(paths);
        const reasons = new Map(failures.map((f) => [f.path, f.status]));
        const complete = missing.length === 0;
        // The time is kept only when every page and list arrived: a page change in the middle
        // would otherwise leave them half fetched and not try again for half an hour.
        if (complete && lists.every(Boolean))
          localStorage.setItem(WARMED_AT_KEY, String(Date.now()));
        setReadiness(
          complete
            ? { state: 'ready', missing: [], justReady: true }
            : {
                state: 'incomplete',
                missing: missing.map((path) => ({ path, status: reasons.get(path) })),
                justReady: false,
              },
        );
        return complete && lists.every(Boolean);
      } finally {
        preparing.current = false;
      }
    },
    [businesses],
  );

  // A "ready" message is shown once, for a few seconds.
  useEffect(() => {
    if (!readiness.justReady) return;
    const timer = setTimeout(() => setReadiness((r) => ({ ...r, justReady: false })), 6_000);
    return () => clearTimeout(timer);
  }, [readiness.justReady]);

  // Once the page has settled and there is a connection; tried again (a few times, then when the
  // app comes back to the front) until every page is held, because a phone may drop the
  // connection or pause the worker part-way.
  useEffect(() => {
    if (!online) return;
    const wait = Number(localStorage.getItem(WARM_DELAY_KEY) ?? WARM_DELAY_MS);
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = () => {
      attempts += 1;
      void prepare(false)
        .then((ok) => {
          if (!ok && attempts < 4) timer = setTimeout(run, 20_000 * attempts);
        })
        .catch(() => undefined);
    };
    timer = setTimeout(run, wait);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void prepare(false).catch(() => undefined);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [online, prepare]);

  // A customer, product, supplier or order was saved (by the user, or an order just sent from the
  // outbox): keep the copy on the device in step, so it is what shows with no connection. A quiet
  // period, so a burst of saves fetches once.
  const businessesRef = useRef(businesses);
  useEffect(() => {
    businessesRef.current = businesses;
  }, [businesses]);

  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const keepInStep = useCallback((slug: string, resource: string) => {
    const business = businessesRef.current.find((b) => b.slug === slug);
    if (!business || offlinePaths([business]).length < 2) return;
    const config = DEALERSHIP_REF_DATA.find((c) => c.entity === resource);
    const orders = resource === 'orders' || resource === 'deliveries';
    if (!config && !orders) return;
    const id = `${business.id}:${config ? resource : 'orders'}`;
    clearTimeout(timers.current.get(id));
    timers.current.set(
      id,
      setTimeout(() => {
        timers.current.delete(id);
        void (
          config
            ? syncOneEntity(business.slug, business.id, config)
            : syncOpenOrders(business.slug, business.id)
        ).catch(() => undefined);
      }, 2_500),
    );
  }, []);

  useEffect(() => {
    keepInStepRef.current = keepInStep;
  }, [keepInStep]);

  useEffect(() => {
    setWriteListener((path) => {
      const match = /^\/?b\/([^/?]+)\/([^/?]+)/.exec(path);
      if (match) keepInStep(decodeURIComponent(match[1]!), match[2]!);
    });
    const pending = timers.current;
    return () => {
      setWriteListener(null);
      for (const timer of pending.values()) clearTimeout(timer);
      pending.clear();
    };
  }, [keepInStep]);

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
      readiness,
      prepare: () => void prepare(true).catch(() => undefined),
    }),
    [online, pending, rejected, refreshCounts, mismatchAlert, dismissMismatch, readiness, prepare],
  );

  useEffect(() => {
    onValue(value);
  }, [value, onValue]);

  return null;
}
