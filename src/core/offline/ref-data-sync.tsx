'use client';

import { useEffect, useRef } from 'react';
import { useCurrentBusiness } from '@/core/auth/session-context';
import { useIsOnline } from './provider';
import { syncAllReferenceData } from './reference-data';

const REF_SYNC_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes

export function RefDataSync() {
  const business = useCurrentBusiness();
  const online = useIsOnline();
  const lastSyncRef = useRef(0);

  useEffect(() => {
    if (!business || !online) return;
    const now = Date.now();
    if (now - lastSyncRef.current < REF_SYNC_INTERVAL_MS) return;
    lastSyncRef.current = now;
    void syncAllReferenceData(business.slug, business.id);
  }, [business, online]);

  return null;
}
