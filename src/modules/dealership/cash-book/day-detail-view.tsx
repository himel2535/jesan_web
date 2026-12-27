'use client';

import { ArrowDownLeft, ArrowLeft, ArrowUpRight, RefreshCw, Scale, Wallet } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { cn } from '@/core/ui/cn';
import { table } from '@/core/ui/list';
import { Money } from '../master-data/shared/display';
import { LoadError } from '../master-data/shared/states';
import { SummaryTile, SummaryTileGrid } from '../dashboard/summary-tile';
import { useCashBookDay } from '../expenses/api';
import { useMethodLabel } from '../expenses/shared';
import { ListSkeleton } from '../expenses/skeletons';
import type { LedgerItem } from '../accounts/types';

function formatTime(isoString: string): string {
  const d = new Date(isoString);
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function EntryTable({ entries, emptyMessage }: { entries: LedgerItem[]; emptyMessage: string }) {
  const t = useTranslations('dealership.cashBook.dayDetail');
  const methodLabel = useMethodLabel();

  if (entries.length === 0) {
    return <p className="py-4 text-center text-sm text-fg-muted">{emptyMessage}</p>;
  }

  return (
    <div className={table.wrap}>
      <table className={table.table}>
        <thead className={table.head}>
          <tr>
            <th scope="col" className={table.th}>
              {t('time')}
            </th>
            <th scope="col" className={table.th}>
              {t('type')}
            </th>
            <th scope="col" className={table.th}>
              {t('person')}
            </th>
            <th scope="col" className={table.th}>
              {t('note')}
            </th>
            <th scope="col" className={table.th}>
              {t('method')}
            </th>
            <th scope="col" className={cn(table.th, 'text-right')}>
              {t('amount')}
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.id} className={table.row}>
              <td className={cn(table.td, 'whitespace-nowrap tabular-nums')}>
                {formatTime(entry.createdAt)}
              </td>
              <td className={table.td}>
                <span className="inline-flex items-center gap-1">
                  <span className="text-sm font-medium">{t(entry.type)}</span>
                </span>
                {entry.code ? (
                  <span className="ml-1.5 text-xs text-fg-muted">{entry.code}</span>
                ) : null}
              </td>
              <td className={table.td}>
                <span className="text-sm">{entry.createdBy.name}</span>
              </td>
              <td className={cn(table.td, 'max-w-[200px] truncate')}>
                <span className="text-sm text-fg-muted">{entry.note ?? '—'}</span>
              </td>
              <td className={table.td}>
                <span className="text-sm">
                  {entry.method ? methodLabel(entry.method, entry.account) : '—'}
                </span>
              </td>
              <td className={cn(table.td, 'text-right font-medium tabular-nums')}>
                <Money value={entry.amount} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CashBookDayDetailView({
  slug,
  businessId,
  date,
}: {
  slug: string;
  businessId: string;
  date: string;
}) {
  const t = useTranslations('dealership.cashBook.dayDetail');
  const tc = useTranslations('dealership.cashBook');
  const methodLabel = useMethodLabel();
  const query = useCashBookDay(slug, businessId, date);

  if (query.isPending) return <ListSkeleton />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  const data = query.data;

  return (
    <div className="space-y-3">
      <Link
        href={`/b/${encodeURIComponent(slug)}/cashbook`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-fg-muted hover:text-fg"
      >
        <ArrowLeft aria-hidden className="size-4" />
        {t('back')}
      </Link>

      <SummaryTileGrid className="sm:grid-cols-2 lg:grid-cols-5">
        <SummaryTile
          hue="blue"
          icon={<Wallet aria-hidden className="size-3.5" />}
          label={tc('openingBalance')}
          value={<Money value={data.openingBalance} />}
        />
        <SummaryTile
          hue="green"
          icon={<ArrowDownLeft aria-hidden className="size-3.5" />}
          label={tc('totalIn')}
          value={<Money value={data.totals.in} />}
        />
        <SummaryTile
          hue="orange"
          icon={<ArrowUpRight aria-hidden className="size-3.5" />}
          label={tc('totalOut')}
          value={<Money value={data.totals.out} />}
        />
        <SummaryTile
          hue="purple"
          icon={<Scale aria-hidden className="size-3.5" />}
          label={tc('closingBalance')}
          value={<Money value={data.closingBalance} />}
          highlighted
        />
        <SummaryTile
          hue="blue"
          icon={<RefreshCw aria-hidden className="size-3.5" />}
          label={t('methodTransferred')}
          value={<Money value={data.totals.methodTransferred} />}
        />
      </SummaryTileGrid>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="space-y-1.5">
          <h2 className="flex items-center gap-2 text-base font-semibold text-fg">
            <ArrowDownLeft aria-hidden className="size-4 text-success" />
            {t('moneyIn')}
            <span className="ml-auto text-sm font-medium text-success tabular-nums">
              <Money value={data.totals.in} />
            </span>
          </h2>
          <EntryTable entries={data.entriesIn} emptyMessage={t('noEntriesIn')} />
        </div>

        <div className="space-y-1.5">
          <h2 className="flex items-center gap-2 text-base font-semibold text-fg">
            <ArrowUpRight aria-hidden className="size-4 text-danger" />
            {t('moneyOut')}
            <span className="ml-auto text-sm font-medium text-danger tabular-nums">
              <Money value={data.totals.out} />
            </span>
          </h2>
          <EntryTable entries={data.entriesOut} emptyMessage={t('noEntriesOut')} />
        </div>
      </div>

      {data.internalTransfers.length > 0 ? (
        <div className="space-y-1.5">
          <h2 className="flex items-center gap-2 text-base font-semibold text-fg">
            <RefreshCw aria-hidden className="size-4 text-fg-muted" />
            {t('internalTransfers')}
            <span className="ml-auto text-sm font-medium text-fg-muted tabular-nums">
              <Money value={data.totals.methodTransferred} />
            </span>
          </h2>
          <div className={table.wrap}>
            <table className={table.table}>
              <thead className={table.head}>
                <tr>
                  <th scope="col" className={table.th}>
                    {t('time')}
                  </th>
                  <th scope="col" className={table.th}>
                    {t('type')}
                  </th>
                  <th scope="col" className={table.th}>
                    {t('person')}
                  </th>
                  <th scope="col" className={table.th}>
                    {t('note')}
                  </th>
                  <th scope="col" className={table.th}>
                    {t('method')}
                  </th>
                  <th scope="col" className={cn(table.th, 'text-right')}>
                    {t('amount')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.internalTransfers.map((entry) => (
                  <tr key={entry.id} className={table.row}>
                    <td className={cn(table.td, 'whitespace-nowrap tabular-nums')}>
                      {formatTime(entry.createdAt)}
                    </td>
                    <td className={table.td}>
                      <span className="text-sm font-medium">{t(entry.type)}</span>
                    </td>
                    <td className={table.td}>
                      <span className="text-sm">{entry.createdBy.name}</span>
                    </td>
                    <td className={cn(table.td, 'max-w-[200px] truncate')}>
                      <span className="text-sm text-fg-muted">{entry.note ?? '—'}</span>
                    </td>
                    <td className={table.td}>
                      <span className="text-sm">
                        {entry.method ? methodLabel(entry.method, entry.account) : '—'}
                      </span>
                    </td>
                    <td className={cn(table.td, 'text-right font-medium tabular-nums')}>
                      <Money value={entry.amount} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
