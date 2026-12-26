'use client';

import { HandCoins, Truck } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useCan } from '@/core/auth/can';
import { cn } from '@/core/ui/cn';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { useSuppliers, useSupplierSummary } from '../master-data/api';
import { Money, PendingFigure, useNameOf } from '../master-data/shared/display';
import { DetailsLink } from '../master-data/shared/row-actions';
import { Panel, flowClass, table } from './ui';

/**
 * The trade-credit view of financing on the investors page: suppliers who have extended credit to
 * the business, biggest due first. Each row is a `Supplier` row from `GET suppliers` with the
 * new `?hasDue=true&sort=balance`; the totals come from `GET suppliers/summary` so the browser
 * never adds money up. Gated by `supplier.due.view` (owner-only), the same permission that puts
 * the money figures on the wire; the panel is hidden otherwise.
 *
 * Owners already see the full list at `/b/<slug>/suppliers`; this preview shows the top 10 and
 * links out when more exist.
 */
export function SuppliersWithCredit({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.capital.suppliersWithCredit');
  const canSee = useCan('supplier.due.view');
  const summary = useSupplierSummary(slug, businessId, canSee);
  const list = useSuppliers(
    slug,
    businessId,
    // Active and inactive both: the money is still owed; sort=balance lines up the biggest due first.
    { hasDue: 'true', sort: 'balance', active: 'all', page: 1 },
  );
  const nameOf = useNameOf();
  const isDesktop = useIsDesktop();
  if (!canSee) return null;

  const items = list.data?.items ?? [];
  const total = list.data?.total ?? 0;
  const extra = Math.max(0, total - items.length);
  const dueCount = summary.data?.dueCount;
  const dueAmount = summary.data?.due;

  return (
    <Panel
      icon={Truck}
      hue="orange"
      title={t('title')}
      note={
        dueCount !== undefined && dueAmount !== undefined ? (
          dueCount === 0 ? (
            t('noteEmpty')
          ) : (
            <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0">
              <span>{t('noteCount', { count: dueCount })}</span>
              <span className="inline-flex items-baseline gap-1">
                <HandCoins aria-hidden className="size-4 shrink-0 self-center" />
                <Money value={dueAmount} className="font-semibold" />
              </span>
              <span className="text-[var(--dash-fg-muted)]">·</span>
              <span className="text-[var(--dash-fg-muted)]">{t('noteHelp')}</span>
            </span>
          )
        ) : (
          <PendingFigure className="w-56" />
        )
      }
    >
      {list.isPending || summary.isPending ? (
        <p className="text-sm">
          <PendingFigure className="w-40" />
        </p>
      ) : list.isError ? (
        <p className="text-sm text-danger">{t('loadError')}</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-[var(--dash-fg-muted)]">{t('empty')}</p>
      ) : isDesktop ? (
        <div className={table.wrap}>
          <table className={table.table}>
            <thead className={table.head}>
              <tr>
                <th scope="col" className={table.th}>
                  {t('columns.name')}
                </th>
                <th scope="col" className={cn(table.th, 'text-right')}>
                  {t('columns.creditLimit')}
                </th>
                <th scope="col" className={cn(table.th, 'text-right')}>
                  {t('columns.owed')}
                </th>
                <th scope="col" className={cn(table.th, 'text-right')}>
                  {t('columns.available')}
                </th>
                <th scope="col" className={cn(table.th, 'text-right')}>
                  {t('columns.usage')}
                </th>
                <th scope="col" className={table.th}>
                  <span className="sr-only">{t('details')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => {
                const href = `/b/${encodeURIComponent(slug)}/suppliers/${row.id}`;
                return (
                  <tr key={row.id} className={table.row}>
                    <th scope="row" className={table.th}>
                      <Link href={href} prefetch={false} className="hover:underline">
                        {nameOf(row)}
                      </Link>
                      {row.code ? (
                        <span className="block font-mono text-xs font-normal text-fg-muted">
                          {row.code}
                        </span>
                      ) : null}
                      {!row.isActive ? (
                        <span className="block text-xs font-normal text-danger">
                          {t('inactive')}
                        </span>
                      ) : null}
                    </th>
                    <td className="px-3 py-3 text-right">
                      {row.creditLimit === null ? '—' : <Money value={row.creditLimit ?? '0'} />}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <Money value={row.currentBalance ?? '0'} className={flowClass.out} />
                    </td>
                    <td className="px-3 py-3 text-right">
                      {row.availableCredit ? <Money value={row.availableCredit} /> : '—'}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {row.creditUsagePercent ? `${row.creditUsagePercent}%` : '—'}
                    </td>
                    <td className="px-4 py-2 text-right">
                      <DetailsLink href={href} name={nameOf(row)} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((row) => {
            const href = `/b/${encodeURIComponent(slug)}/suppliers/${row.id}`;
            return (
              <li
                key={row.id}
                className="rounded-card border border-[var(--dash-border)] bg-surface p-2"
              >
                <Link href={href} prefetch={false} className="block hover:underline">
                  <span className="font-medium">{nameOf(row)}</span>
                  {row.code ? (
                    <span className="block font-mono text-xs text-fg-muted">{row.code}</span>
                  ) : null}
                </Link>
                <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                  <dt className="text-fg-muted">{t('columns.owed')}</dt>
                  <dd className="text-right">
                    <Money value={row.currentBalance ?? '0'} />
                  </dd>
                  <dt className="text-fg-muted">{t('columns.creditLimit')}</dt>
                  <dd className="text-right">
                    {row.creditLimit === null ? '—' : <Money value={row.creditLimit ?? '0'} />}
                  </dd>
                  <dt className="text-fg-muted">{t('columns.available')}</dt>
                  <dd className="text-right">
                    {row.availableCredit ? <Money value={row.availableCredit} /> : '—'}
                  </dd>
                  <dt className="text-fg-muted">{t('columns.usage')}</dt>
                  <dd className="text-right tabular-nums">
                    {row.creditUsagePercent ? `${row.creditUsagePercent}%` : '—'}
                  </dd>
                </dl>
                <div className="mt-1.5 flex justify-end">
                  <DetailsLink href={href} name={nameOf(row)} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {extra > 0 ? (
        <p className="text-sm">
          <Link
            href={`/b/${encodeURIComponent(slug)}/suppliers`}
            prefetch={false}
            className="font-medium text-primary hover:underline"
          >
            {t('seeMore', { count: extra })}
          </Link>
        </p>
      ) : null}
    </Panel>
  );
}
