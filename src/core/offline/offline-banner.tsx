'use client';

import { CloudOff, RefreshCw, AlertTriangle, CircleCheck, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useFormat } from '@/core/i18n/use-format';
import { useOffline } from './provider';

/**
 * A banner below the topbar that shows the current offline/sync state:
 * - Offline: yellow "অফলাইন · X টা কাজ জমা আছে"
 * - Syncing: blue "সিঙ্ক হচ্ছে…"
 * - Rejected: red "X টা কাজ ফেরত এসেছে"
 * - Mismatch: amber alert with server vs device values
 *
 * Hidden when online and nothing is pending.
 */
export function OfflineBanner() {
  const t = useTranslations('offline');
  const { number } = useFormat();
  const {
    isOnline,
    pendingCount,
    rejectedCount,
    mismatchAlert,
    dismissMismatch,
    triggerSync,
    readiness,
    prepare,
  } = useOffline();

  // Mismatch alert takes priority.
  if (mismatchAlert) {
    const mismatches = mismatchAlert.mismatch;
    return (
      <div
        role="alert"
        className="text-warning-fg flex items-center gap-3 border-b border-warning/30 bg-warning/10 px-4 py-2 text-sm"
      >
        <AlertTriangle aria-hidden className="size-4 shrink-0" />
        <span className="flex-1">
          {t('mismatchAlert')}
          {mismatches &&
            Object.entries(mismatches).map(([field, vals]) => {
              const label =
                field === 'totalAmount'
                  ? t('field.totalAmount')
                  : field === 'amount'
                    ? t('field.amount')
                    : field;
              return (
                <span key={field} className="ms-1 font-medium">
                  {`(${label}: ${t('mismatchServer')} ${number(vals.server)}, ${t('mismatchDevice')} ${number(vals.device)})`}
                </span>
              );
            })}
        </span>
        <button
          type="button"
          onClick={dismissMismatch}
          className="shrink-0 rounded p-1 hover:bg-warning/20"
          aria-label={t('dismiss')}
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
    );
  }

  // Rejected entries.
  if (rejectedCount > 0) {
    return (
      <div
        role="alert"
        className="flex items-center gap-3 border-b border-danger/30 bg-danger/10 px-4 py-2 text-sm text-danger"
      >
        <AlertTriangle aria-hidden className="size-4 shrink-0" />
        <span className="flex-1">{t('rejectedBanner', { count: rejectedCount })}</span>
      </div>
    );
  }

  // Offline with pending items.
  if (!isOnline) {
    return (
      <div
        role="status"
        className="text-warning-fg flex items-center gap-3 border-b border-warning/30 bg-warning/10 px-4 py-2 text-sm"
      >
        <CloudOff aria-hidden className="size-4 shrink-0" />
        <span className="flex-1">
          {pendingCount > 0
            ? t('offlineWithPending', { count: pendingCount })
            : t('offlineNoPending')}
        </span>
      </div>
    );
  }

  // Online with pending items (syncing).
  if (pendingCount > 0) {
    return (
      <div
        role="status"
        className="border-info/30 bg-info/10 text-info flex items-center gap-3 border-b px-4 py-2 text-sm"
      >
        <RefreshCw aria-hidden className="size-4 shrink-0 animate-spin" />
        <span className="flex-1">{t('syncing', { count: pendingCount })}</span>
        <button
          type="button"
          onClick={triggerSync}
          className="hover:bg-info/20 shrink-0 rounded px-2 py-0.5 text-xs font-medium"
        >
          {t('syncNow')}
        </button>
      </div>
    );
  }

  // Online, nothing to send: say whether the device is ready to be used with no connection.
  if (readiness.state === 'preparing') {
    return (
      <div
        role="status"
        className="border-info/30 bg-info/10 text-info flex items-center gap-3 border-b px-4 py-2 text-sm"
      >
        <RefreshCw aria-hidden className="size-4 shrink-0 animate-spin" />
        <span className="flex-1">{t('preparing')}</span>
      </div>
    );
  }
  if (readiness.state === 'incomplete') {
    const names = readiness.missing
      .slice(0, 3)
      .map((m) => `${m.path.replace(/^\/b\/[^/]+/, '') || '/'}${m.status ? ` (${m.status})` : ''}`)
      .join(', ');
    return (
      <div
        role="status"
        className="text-warning-fg flex items-center gap-3 border-b border-warning/30 bg-warning/10 px-4 py-2 text-sm"
      >
        <AlertTriangle aria-hidden className="size-4 shrink-0" />
        <span className="flex-1">
          {t('incomplete', { count: readiness.missing.length })}
          {names ? <span className="ms-1 opacity-80">{names}</span> : null}
        </span>
        <button
          type="button"
          onClick={prepare}
          className="min-h-10 shrink-0 rounded px-2 text-xs font-medium hover:bg-warning/20"
        >
          {t('saveAgain')}
        </button>
      </div>
    );
  }
  if (readiness.state === 'ready' && readiness.justReady) {
    return (
      <div
        role="status"
        className="flex items-center gap-3 border-b border-success/30 bg-success/10 px-4 py-2 text-sm text-success"
      >
        <CircleCheck aria-hidden className="size-4 shrink-0" />
        <span className="flex-1">{t('ready')}</span>
      </div>
    );
  }

  return null;
}
