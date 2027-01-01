'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { OfflineContext, OFFLINE_FALLBACK, type OfflineContextValue } from './offline-context';

type EngineComponent = React.ComponentType<{
  onValue: (v: OfflineContextValue) => void;
}>;

export function LazyOfflineProvider({ children }: { children: ReactNode }) {
  const [value, setValue] = useState<OfflineContextValue>(OFFLINE_FALLBACK);
  const [Engine, setEngine] = useState<EngineComponent | null>(null);

  useEffect(() => {
    void import('./offline-engine').then((m) => setEngine(() => m.OfflineEngine));
  }, []);

  return (
    <OfflineContext.Provider value={value}>
      {Engine && <Engine onValue={setValue} />}
      {children}
    </OfflineContext.Provider>
  );
}
