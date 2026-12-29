'use client';

import { Building2, CreditCard, Landmark, Plus, Smartphone, Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useCan } from '@/core/auth/can';
import { absoluteMoney, isNegativeMoney, sumMoney } from '@/core/lib/money';
import { Button } from '@/core/ui/button';
import { cn } from '@/core/ui/cn';
import { EmptyState } from '@/core/ui/empty-state';
import { BankAccountsSkeleton } from '@/core/ui/skeleton';
import { CardList, MobileCard } from '@/core/ui/mobile-card';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { KpiGrid, KpiStat, Panel, table, type CapitalHue } from '../capital/ui';
import { Money } from '../master-data/shared/display';
import { DetailsLink, RowActions } from '../master-data/shared/row-actions';
import { LoadError } from '../master-data/shared/states';
import { useMethodLabel } from '../sales/shared';
import { AccountForm } from './account-form';
import { useAccountBalances, usePaymentAccounts, useUpdateAccount } from './api';
import { accountText } from './label';
import type { PaymentAccount } from './types';

const OTHER_HUES: CapitalHue[] = ['green', 'purple', 'orange', 'teal'];

/**
 * The business's bank and mobile accounts and what each holds (`cashbook.view`; opening and
 * changing them needs `payment.account.manage`). Every figure is jesan-api's.
 */
export function BankAccountsView({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.bankAccounts');
  const tc = useTranslations('dealership.common');
  const isDesktop = useIsDesktop();
  const methodLabel = useMethodLabel();
  const canSeeBalances = useCan('cashbook.view');
  const canManage = useCan('payment.account.manage');
  const list = usePaymentAccounts(slug, businessId);
  const balances = useAccountBalances(slug, businessId, canSeeBalances);
  const update = useUpdateAccount(slug, businessId);
  const [editing, setEditing] = useState<PaymentAccount | 'new' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (list.isPending) return <BankAccountsSkeleton />;
  if (list.isError) return <LoadError error={list.error} onRetry={() => void list.refetch()} />;

  const held = new Map((balances.data?.accounts ?? []).map((a) => [a.id, a]));
  const canSeeLimits = canSeeBalances || canManage;
  const base = `/b/${encodeURIComponent(slug)}/bank-accounts`;

  // Bank vs. mobile, and what is left of every CC/OD limit: added up here (BigInt, not float)
  // from the same rows the table shows, so the two stay in step with each other.
  const accounts = balances.data?.accounts ?? [];
  const bankAccounts = accounts.filter((a) => a.channel === 'bank');
  const mobileAccounts = accounts.filter((a) => a.channel !== 'bank');
  const bankTotal = sumMoney(bankAccounts.map((a) => a.balance)) ?? '0.00';
  const mobileTotal = sumMoney(mobileAccounts.map((a) => a.balance)) ?? '0.00';
  const bankMobileTotal = sumMoney([bankTotal, mobileTotal]) ?? '0.00';
  const limited = accounts.filter((a) => a.overdraftLimit !== null && a.available !== null);
  const totalLimit = sumMoney(limited.map((a) => a.overdraftLimit as string)) ?? '0.00';
  const totalAvailable = sumMoney(limited.map((a) => a.available as string)) ?? '0.00';
  const totalDrawn =
    sumMoney(limited.map((a) => (isNegativeMoney(a.balance) ? absoluteMoney(a.balance) : '0'))) ??
    '0.00';

  const title = (account: PaymentAccount) => (
    <span className="flex flex-wrap items-center gap-2">
      {account.channel === 'bank' ? (
        <Landmark aria-hidden className="size-4 text-fg-muted" />
      ) : (
        <Smartphone aria-hidden className="size-4 text-fg-muted" />
      )}
      {account.bankName ?? methodLabel(account.channel)}
      {account.isActive ? null : (
        <span className="text-xs font-medium text-danger">{t('inactive')}</span>
      )}
    </span>
  );
  const numberOf = (account: PaymentAccount) => account.accountNumber ?? `••${account.numberLast4}`;
  const balanceOf = (account: PaymentAccount) => {
    const row = held.get(account.id);
    if (!row) return null;
    return (
      <>
        <Money value={row.balance} />
        {row.available !== null ? (
          <span className="block text-xs font-normal text-fg-muted">
            {t('available')}: <Money value={row.available} />
          </span>
        ) : null}
      </>
    );
  };
  const typeOf = (account: PaymentAccount) =>
    account.channel !== 'bank' ? t('types.mobile') : t(`types.${account.accountType ?? 'unset'}`);
  const limitOf = (account: PaymentAccount) => {
    const limit = held.get(account.id)?.overdraftLimit ?? account.overdraftLimit;
    return limit ? <Money value={limit} /> : null;
  };
  const actions = (account: PaymentAccount, variant?: 'link') => (
    <div className="flex items-center justify-end gap-1.5">
      {canSeeBalances ? (
        <DetailsLink href={`${base}/${account.id}`} name={accountText(account)} variant={variant} />
      ) : null}
      <RowActions
        name={accountText(account)}
        isActive={account.isActive}
        onEdit={canManage ? () => setEditing(account) : undefined}
        canDeactivate={canManage}
        onToggleActive={(reason) =>
          update.mutateAsync({ id: account.id, patch: { isActive: !account.isActive, reason } })
        }
      />
    </div>
  );

  return (
    <div className="space-y-2">
      <div role="status">
        {notice ? <p className="text-sm font-medium text-success">{notice}</p> : null}
      </div>
      {canSeeBalances && balances.isError ? (
        <LoadError error={balances.error} onRetry={() => void balances.refetch()} />
      ) : null}
      {canSeeBalances && balances.data ? (
        <KpiGrid columns="sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(14rem,1fr))]">
          <KpiStat
            hue="blue"
            icon={Landmark}
            label={t('total')}
            value={<Money value={balances.data.total} />}
          />
          {balances.data.others.map((row, i) => (
            <KpiStat
              key={row.method}
              hue={OTHER_HUES[i % OTHER_HUES.length] ?? 'green'}
              icon={Wallet}
              label={
                row.unassigned
                  ? t('unassigned', { method: methodLabel(row.method) })
                  : methodLabel(row.method)
              }
              value={<Money value={row.balance} />}
            />
          ))}
          <KpiStat
            hue="teal"
            icon={Building2}
            label={t('bankMobileTotal')}
            value={<Money value={bankMobileTotal} />}
            note={
              bankAccounts.length === 0 && mobileAccounts.length === 0 ? undefined : (
                <span className="flex flex-wrap gap-x-2">
                  {bankAccounts.length > 0 ? (
                    <span>
                      {t('breakdown.bank')}: <Money value={bankTotal} />
                    </span>
                  ) : null}
                  {mobileAccounts.length > 0 ? (
                    <span>
                      {t('breakdown.mobile')}: <Money value={mobileTotal} />
                    </span>
                  ) : null}
                </span>
              )
            }
          />
          {limited.length > 0 ? (
            <KpiStat
              hue="orange"
              icon={CreditCard}
              label={t('ccOdRemaining')}
              value={<Money value={totalAvailable} />}
              note={
                <span className="flex flex-wrap gap-x-2">
                  <span>
                    {t('breakdown.limit')}: <Money value={totalLimit} />
                  </span>
                  <span>
                    {t('breakdown.drawn')}: <Money value={totalDrawn} />
                  </span>
                </span>
              }
            />
          ) : null}
        </KpiGrid>
      ) : null}
      {balances.data?.others.some((row) => row.unassigned && /[1-9]/.test(row.balance)) ? (
        <p className="text-sm text-fg-muted">{t('unassignedHint')}</p>
      ) : null}

      <Panel
        icon={Landmark}
        title={t('list')}
        action={
          canManage ? (
            <Button onClick={() => setEditing('new')}>
              <Plus aria-hidden className="size-4" />
              {t('new')}
            </Button>
          ) : null
        }
      >
        {list.data.items.length === 0 ? (
          <EmptyState icon={Landmark} title={t('emptyTitle')} description={t('emptyDescription')} />
        ) : isDesktop ? (
          <div className={table.wrap}>
            <table className={table.table}>
              <thead className={table.head}>
                <tr>
                  <th scope="col" className={table.th}>
                    {t('col.bank')}
                  </th>
                  <th scope="col" className={table.th}>
                    {t('col.branch')}
                  </th>
                  <th scope="col" className={table.th}>
                    {t('col.type')}
                  </th>
                  <th scope="col" className={table.th}>
                    {t('form.accountName')}
                  </th>
                  <th scope="col" className={table.th}>
                    {t('form.accountNumber')}
                  </th>
                  {canSeeLimits ? (
                    <th scope="col" className={cn(table.th, 'text-right')}>
                      {t('col.limit')}
                    </th>
                  ) : null}
                  {canSeeBalances ? (
                    <th scope="col" className={cn(table.th, 'text-right')}>
                      {t('col.balance')}
                    </th>
                  ) : null}
                  <th scope="col" className={table.th}>
                    <span className="sr-only">{tc('details')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.data.items.map((account) => (
                  <tr key={account.id} className={table.row}>
                    <th scope="row" className={cn(table.td, 'font-medium')}>
                      {title(account)}
                    </th>
                    <td className={table.td}>{account.branchName ?? '—'}</td>
                    <td className={table.td}>{typeOf(account)}</td>
                    <td className={table.td}>{account.accountName}</td>
                    <td className={cn(table.td, 'font-mono whitespace-nowrap')}>
                      {numberOf(account)}
                    </td>
                    {canSeeLimits ? (
                      <td className={cn(table.td, 'text-right')}>{limitOf(account) ?? '—'}</td>
                    ) : null}
                    {canSeeBalances ? (
                      <td className={cn(table.td, 'text-right text-base font-semibold')}>
                        {balanceOf(account)}
                      </td>
                    ) : null}
                    <td className="px-3 py-2">{actions(account)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <CardList>
            {list.data.items.map((account) => {
              const balance = balanceOf(account);
              const limit = limitOf(account);
              return (
                <MobileCard
                  key={account.id}
                  href={canSeeBalances ? `${base}/${account.id}` : undefined}
                  title={title(account)}
                  meta={
                    <>
                      {account.accountName} · <span className="font-mono">{numberOf(account)}</span>
                    </>
                  }
                  facts={[
                    balance ? { label: t('col.balance'), value: balance, emphasis: true } : null,
                    limit ? { label: t('col.limit'), value: limit } : null,
                    {
                      label: t('col.type'),
                      value: account.branchName
                        ? `${typeOf(account)} · ${account.branchName}`
                        : typeOf(account),
                      wide: !balance || !limit,
                    },
                  ]}
                  actions={actions(account, 'link')}
                />
              );
            })}
          </CardList>
        )}
      </Panel>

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
