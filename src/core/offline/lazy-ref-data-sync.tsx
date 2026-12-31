'use client';

import dynamic from 'next/dynamic';

const RefDataSync = dynamic(() => import('./ref-data-sync').then((m) => m.RefDataSync), {
  ssr: false,
});

export function LazyRefDataSync() {
  return <RefDataSync />;
}
