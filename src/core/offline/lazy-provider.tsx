'use client';

import dynamic from 'next/dynamic';
import type { ReactNode } from 'react';

const OfflineProvider = dynamic(() => import('./provider').then((m) => m.OfflineProvider), {
  ssr: false,
});

export function LazyOfflineProvider({ children }: { children: ReactNode }) {
  return <OfflineProvider>{children}</OfflineProvider>;
}
