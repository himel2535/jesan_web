'use client';

import { Landmark, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useCan } from '@/core/auth/can';
import { Button } from '@/core/ui/button';
import { cn } from '@/core/ui/cn';
import { EmptyState } from '@/core/ui/empty-state';
import { ListSkeleton } from '@/core/ui/skeleton';
import { Money } from '../master-data/shared/display';
import { DetailsLink, RowActions } from '../master-data/shared/row-actions';
import { LoadError } from '../master-data/shared/states';
import { useMethodLabel } from '../sales/shared';
import { AccountForm } from './account-form';
import { useAccountBalances, usePaymentAccounts, useUpdateAccount } from './api';
import { accountText } from './label';
import type { PaymentAccount } from './types';

/**
 * The business's bank and mobile accounts and what each holds (`cashbook.view`; opening and
 * changing them needs `payment.account.manage`). Every figure is jesan-api's.
 */
export function BankAccountsView({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.bankAccounts');
  const methodLabel = useMethodLabel();
  const canSeeBalances = useCan('cashbook.view');
  const canManage = useCan('payment.account.manage');
  const list = usePaymentAccounts(slug, businessId);
  const balances = useAccountBalances(slug, businessId, canSeeBalances);
  const update = useUpdateAccount(slug, businessId);
  const [editing, setEditing] = useState<PaymentAccount | 'new' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (list.isPending) return <ListSkeleton />;
  if (list.isError) return <LoadError error={list.error} onRetry={() => void list.refetch()} />;

  const held = new Map((balances.data?.accounts ?? []).map((a) => [a.id, a.balance]));
  const base = `/b/${encodeURIComponent(slug)}/bank-accounts`;

  return (
    <div className="space-y-4">
      <div role="status">
        {notice ? <p className="text-sm font-medium text-success">{notice}</p> : null}
      </div>
      {canManage ? (
        <div className="flex justify-end">
          <Button onClick={() => setEditing('new')}>
            <Plus aria-hidden className="size-4" />
            {t('new')}
          </Button>
        </div>
      ) : null}

      {canSeeBalances && balances.isError ? (
        <LoadError error={balances.error} onRetry={() => void balances.refetch()} />
      ) : null}
      {canSeeBalances && balances.data ? (
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Tile label={t('total')} value={balances.data.total} strong />
          {balances.data.others.map((row) => (
            <Tile
              key={row.method}
              label={
                row.unassigned
                  ? t('unassigned', { method: methodLabel(row.method) })
                  : methodLabel(row.method)
              }
              value={row.balance}
            />
          ))}
        </dl>
      ) : null}
      {balances.data?.others.some((row) => row.unassigned && /[1-9]/.test(row.balance)) ? (
        <p className="text-sm text-fg-muted">{t('unassignedHint')}</p>
      ) : null}

      {list.data.items.length === 0 ? (
        <EmptyState icon={Landmark} title={t('emptyTitle')} description={t('emptyDescription')} />
      ) : (
        <ul className="space-y-2">
          {list.data.items.map((account) => {
            const balance = held.get(account.id);
            return (
              <li
                key={account.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface p-4"
              >
                <div className="min-w-0">
                  <p className="font-medium">
                    {account.bankName ?? methodLabel(account.channel)}
                    {account.branchName ? ` · ${account.branchName}` : ''}
                    {account.isActive ? null : (
                      <span className="ml-2 text-xs font-medium text-danger">{t('inactive')}</span>
                    )}
                  </p>
                  <p className={cn('text-sm text-fg-muted')}>
                    {account.accountName} ·{' '}
                    <span className="font-mono">
                      {account.accountNumber ?? `••${account.numberLast4}`}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {balance === undefined ? null : (
                    <p className="text-lg font-semibold tabular-nums">
                      <Money value={balance} />
                    </p>
                  )}
                  {canSeeBalances ? (
                    <DetailsLink href={`${base}/${account.id}`} name={accountText(account)} />
                  ) : null}
                  <RowActions
                    name={accountText(account)}
                    isActive={account.isActive}
                    onEdit={canManage ? () => setEditing(account) : undefined}
                    canDeactivate={canManage}
                    onToggleActive={(reason) =>
                      update.mutateAsync({
                        id: account.id,
                        patch: { isActive: !account.isActive, reason },
                      })
                    }
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editing ? (
        <AccountForm
          slug={slug}
          businessId={businessId}
          account={editing === 'new' ? null : editing}
          channels={list.data.channels}
          onClose={() => setEditing(null)}
          onSaved={setNotice}
        />
      ) : null}
    </div>
  );
}

function Tile({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="rounded-card border border-border bg-surface p-4">
      <dt className="text-sm text-fg-muted">{label}</dt>
      <dd className={cn('mt-1 text-lg tabular-nums', strong ? 'font-bold' : 'font-semibold')}>
        <Money value={value} />
      </dd>
    </div>
  );
}
