'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/core/auth/session-context';
import {
  addConnectivityListener,
  isOnline as checkIsOnline,
  registerBackgroundSync,
  setOnSwSync,
  startConnectivityMonitor,
  stopConnectivityMonitor,
} from './connectivity';
import { startSyncEngine, stopSyncEngine, setSyncCallbacks, triggerSync } from './sync-engine';
import { pendingCount as getPendingCount, rejectedCount as getRejectedCount } from './outbox';
import { clearOtherUserData } from './db';
import type { OutboxEntry } from './db';

interface OfflineContextValue {
  isOnline: boolean;
  pendingCount: number;
  rejectedCount: number;
  triggerSync: () => void;
  refreshCounts: () => Promise<void>;
  mismatchAlert: OutboxEntry | null;
  dismissMismatch: () => void;
}

const OfflineContext = createContext<OfflineContextValue | null>(null);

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

export function OfflineProvider({ children }: { children: ReactNode }) {
  const { user } = useSession();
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

    // Load initial counts.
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
      setOnSwSync(null);
      removeListener();
    };
  }, [user.id, queryClient]);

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

  return <OfflineContext.Provider value={value}>{children}</OfflineContext.Provider>;
}

export function useOffline(): OfflineContextValue {
  const ctx = useContext(OfflineContext);
  if (!ctx) throw new Error('useOffline must be used inside <OfflineProvider>');
  return ctx;
}

export function useIsOnline(): boolean {
  return useOffline().isOnline;
}
