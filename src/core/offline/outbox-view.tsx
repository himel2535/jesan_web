'use client';

import {
  Check,
  CloudOff,
  CloudUpload,
  RefreshCw,
  Trash2,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/core/ui/button';
import { EmptyState } from '@/core/ui/empty-state';
import { PageHeader } from '@/core/ui/page-header';
import { Pill, type PillTone } from '@/core/ui/pill';
import { useFormat } from '@/core/i18n/use-format';
import { useErrorMessage } from '@/core/api/field-errors';
import { can } from '@/core/auth/permissions';
import { useCurrentBusiness } from '@/core/auth/session-context';
import { FOLLOW_UPS_BY_TYPE } from './follow-ups';
import { DEPENDENCY_REJECTED } from './sync-engine';
import { useOffline } from './provider';
import { listByBusiness, remove, purgeSynced } from './outbox';
import type { OutboxEntry, OutboxStatus } from './db';

const STATUS_TONE: Record<OutboxStatus, PillTone> = {
  pending: 'warning',
  syncing: 'info',
  synced: 'success',
  rejected: 'danger',
};

function StatusPill({ status }: { status: OutboxStatus }) {
  const t = useTranslations('offline');
  const label =
    status === 'pending'
      ? t('status.pending')
      : status === 'syncing'
        ? t('status.syncing')
        : status === 'synced'
          ? t('status.synced')
          : t('status.rejected');
  return <Pill tone={STATUS_TONE[status]}>{label}</Pill>;
}

function StatusIcon({ status }: { status: OutboxStatus }) {
  switch (status) {
    case 'pending':
      return <Clock className="text-warning-fg inline size-4" />;
    case 'syncing':
      return <RefreshCw className="text-info inline size-4 animate-spin" />;
    case 'synced':
      return <Check className="inline size-4 text-success" />;
    case 'rejected':
      return <AlertTriangle className="inline size-4 text-danger" />;
  }
}

function typeLabel(
  t: (
    key:
      | 'type.order'
      | 'type.collection'
      | 'type.delivery'
      | 'type.purchase'
      | 'type.expense'
      | 'type.supplier-payment',
  ) => string,
  type: string,
): string {
  switch (type) {
    case 'order':
      return t('type.order');
    case 'collection':
      return t('type.collection');
    case 'delivery':
      return t('type.delivery');
    case 'purchase':
      return t('type.purchase');
    case 'expense':
      return t('type.expense');
    case 'supplier-payment':
      return t('type.supplier-payment');
    default:
      return type;
  }
}

function fieldLabel(
  t: (key: 'field.totalAmount' | 'field.amount') => string,
  field: string,
): string {
  switch (field) {
    case 'totalAmount':
      return t('field.totalAmount');
    case 'amount':
      return t('field.amount');
    default:
      return field;
  }
}

export function OutboxView({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('offline');
  const business = useCurrentBusiness();
  const followUps = FOLLOW_UPS_BY_TYPE[business?.type ?? ''] ?? [];
  const { date, money } = useFormat();
  const { byCode } = useErrorMessage();
  const { isOnline, triggerSync, refreshCounts } = useOffline();
  const [entries, setEntries] = useState<OutboxEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const fmtDate = useCallback(
    (iso: string) =>
      date(iso, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
    [date],
  );

  const load = useCallback(
    () =>
      listByBusiness(businessId).then(
        (items) => {
          setEntries(items);
          setLoading(false);
        },
        () => setLoading(false),
      ),
    [businessId],
  );

  useEffect(() => {
    load();
    const timer = setInterval(load, 3000);
    return () => clearInterval(timer);
  }, [load]);

  const handleDelete = useCallback(
    async (id: number) => {
      await remove(id);
      await refreshCounts();
      await load();
    },
    [refreshCounts, load],
  );

  const handlePurge = useCallback(async () => {
    await purgeSynced();
    await refreshCounts();
    await load();
  }, [refreshCounts, load]);

  const syncedCount = entries.filter((e) => e.status === 'synced').length;
  const hasPending = entries.some((e) => e.status === 'pending');

  if (loading) {
    return (
      <div className="p-6">
        <div className="bg-surface-hover h-8 w-48 animate-pulse rounded" />
      </div>
    );
  }

  const headerActions = (
    <div className="flex gap-2">
      {syncedCount > 0 && (
        <Button size="md" variant="ghost" onClick={handlePurge}>
          {t('clearSynced')}
        </Button>
      )}
      {!isOnline && (
        <div className="text-warning-fg flex items-center gap-1.5 rounded-lg bg-warning/10 px-3 py-1.5 text-sm">
          <CloudOff className="size-4" />
          {t('offlineNoPending')}
        </div>
      )}
      {isOnline && hasPending && (
        <Button size="md" onClick={triggerSync}>
          <RefreshCw className="size-4" />
          {t('syncNow')}
        </Button>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-3xl p-4 sm:p-6">
      <PageHeader title={t('outboxTitle')} actions={headerActions} />

      {entries.length === 0 ? (
        <EmptyState
          icon={CloudUpload}
          title={t('outboxEmpty')}
          description={t('outboxEmptyDesc')}
        />
      ) : (
        <div className="mt-4 space-y-3">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="rounded-xl border border-border bg-surface p-4 shadow-sm"
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5">
                  <StatusIcon status={entry.status} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{typeLabel(t, entry.type)}</span>
                    <StatusPill status={entry.status} />
                  </div>
                  {entry.summary && (entry.summary.party || entry.summary.amount) ? (
                    <p className="mt-0.5 text-sm">
                      {entry.summary.party}
                      {entry.summary.party && entry.summary.amount ? ' · ' : null}
                      {entry.summary.amount ? money(entry.summary.amount) : null}
                    </p>
                  ) : null}
                  <p className="mt-0.5 text-xs text-fg-muted">{fmtDate(entry.createdAt)}</p>

                  {entry.status === 'synced' && entry.syncedAt && (
                    <p className="mt-1 text-sm text-success">
                      {t('syncedAt', { time: fmtDate(entry.syncedAt) })}
                      {(() => {
                        const resp = entry.serverResponse as { code?: string } | null;
                        return resp?.code ? (
                          <span className="ms-1 font-mono text-xs">{`#${resp.code}`}</span>
                        ) : null;
                      })()}
                    </p>
                  )}

                  {entry.status === 'rejected' && entry.error && (
                    <div className="mt-2 rounded-lg bg-danger/10 p-3 text-sm text-danger">
                      <p className="font-medium">
                        {entry.error.code === DEPENDENCY_REJECTED
                          ? t('dependencyRejected')
                          : (byCode(entry.error.code) ?? entry.error.code)}
                      </p>
                    </div>
                  )}

                  {entry.status === 'pending' && entry.id !== undefined
                    ? followUps
                        .filter(
                          (f) =>
                            f.type === entry.type &&
                            business &&
                            can(business.permissions, f.permission),
                        )
                        .map((f) => (
                          <Link
                            key={f.labelKey}
                            href={f.href(slug, `outbox:${entry.id}`)}
                            className="hover:bg-surface-hover mt-2 inline-flex min-h-10 items-center rounded-lg border border-border px-3 text-sm font-medium text-primary"
                          >
                            {t(f.labelKey)}
                          </Link>
                        ))
                    : null}

                  {entry.mismatch && (
                    <div className="text-warning-fg mt-2 rounded-lg bg-warning/10 p-3 text-sm">
                      <p className="font-medium">{t('mismatchAlert')}</p>
                      {Object.entries(entry.mismatch).map(([field, vals]) => (
                        <p key={field} className="mt-0.5 text-xs">
                          {`${fieldLabel(t, field)}: ${t('mismatchServer')} ${String(vals.server)}, ${t('mismatchDevice')} ${String(vals.device)}`}
                        </p>
                      ))}
                    </div>
                  )}
                </div>

                {(entry.status === 'rejected' || entry.status === 'synced') && entry.id != null && (
                  <button
                    type="button"
                    onClick={() => handleDelete(entry.id!)}
                    className="hover:bg-surface-hover shrink-0 rounded p-1.5 text-fg-muted hover:text-danger"
                    aria-label={t('deleteEntry')}
                  >
                    <Trash2 className="size-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
