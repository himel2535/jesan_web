'use client';

import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Printer,
  RefreshCw,
  Scale,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { cn } from '@/core/ui/cn';
import { table } from '@/core/ui/list';
import { Money } from '../master-data/shared/display';
import { LoadError } from '../master-data/shared/states';
import { SummaryTile, SummaryTileGrid } from '../dashboard/summary-tile';
import { useCashBookDay } from '../expenses/api';
import { useMethodLabel } from '../expenses/shared';
import { CashBookDayDetailSkeleton } from './skeletons';
import type { CashBookDayEntry } from '../expenses/types';

function nameSource(entry: CashBookDayEntry, isBn: boolean): string | null {
  const d = entry.details;
  if (!d) return null;
  const party = (isBn ? d.partyNameBn : null) ?? d.partyNameEn ?? null;
  if (party) return party;
  const cat = isBn ? d.categoryNameBn : d.categoryNameEn;
  if (cat) return cat;
  if (d.isFreight) return null;
  return null;
}

function EntryTable({
  entries,
  emptyMessage,
}: {
  entries: CashBookDayEntry[];
  emptyMessage: string;
}) {
  const t = useTranslations('dealership.cashBook.dayDetail');
  const methodLabel = useMethodLabel();
  const locale = useLocale();
  const isBn = locale === 'bn';

  if (entries.length === 0) {
    return (
      <div className={cn(table.wrap, 'flex h-full items-center justify-center')}>
        <p className="py-6 text-center text-sm text-fg-muted">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className={cn(table.wrap, 'h-full')}>
      <table className={table.table}>
        <thead className={table.head}>
          <tr>
            <th scope="col" className={table.th}>
              {t('typeCode')}
            </th>
            <th scope="col" className={table.th}>
              {t('nameSource')}
            </th>
            <th scope="col" className={table.th}>
              {t('methodAccount')}
            </th>
            <th scope="col" className={cn(table.th, 'text-right')}>
              {t('amount')}
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => {
            const d = entry.details;
            const name = nameSource(entry, isBn);
            const freight = d?.isFreight;

            return (
              <tr key={entry.id} className={table.row}>
                <td className={table.td}>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium">
                      {t(entry.type as 'collection')}
                      {freight ? (
                        <span className="ml-1.5 text-xs font-normal text-fg-muted">
                          ({t('freight')})
                        </span>
                      ) : null}
                    </span>
                    {(d?.sourceCode ?? entry.code) ? (
                      <span className="text-xs text-fg-muted">{d?.sourceCode ?? entry.code}</span>
                    ) : null}
                  </div>
                </td>
                <td className={table.td}>
                  <span className="text-sm font-medium">{name ?? '—'}</span>
                </td>
                <td className={table.td}>
                  <span className="text-sm">
                    {entry.method ? methodLabel(entry.method, entry.account) : '—'}
                  </span>
                </td>
                <td className={cn(table.td, 'text-right font-semibold tabular-nums')}>
                  <Money value={entry.amount} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function TransferTable({ entries }: { entries: CashBookDayEntry[] }) {
  const t = useTranslations('dealership.cashBook.dayDetail');
  const methodLabel = useMethodLabel();

  return (
    <div className={table.wrap}>
      <table className={table.table}>
        <thead className={table.head}>
          <tr>
            <th scope="col" className={table.th}>
              {t('typeCode')}
            </th>
            <th scope="col" className={table.th}>
              {t('transferFrom')}
            </th>
            <th scope="col" className={table.th}>
              {t('transferTo')}
            </th>
            <th scope="col" className={cn(table.th, 'text-right')}>
              {t('amount')}
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => {
            const d = entry.details;

            const fromLabel = d?.fromMethod
              ? methodLabel(d.fromMethod, d.fromAccount ?? null)
              : entry.direction === 'out'
                ? entry.method
                  ? methodLabel(entry.method, entry.account)
                  : '—'
                : '—';
            const toLabel = d?.toMethod
              ? methodLabel(d.toMethod, d.toAccount ?? null)
              : entry.direction === 'in'
                ? entry.method
                  ? methodLabel(entry.method, entry.account)
                  : '—'
                : '—';

            return (
              <tr key={entry.id} className={table.row}>
                <td className={table.td}>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium">{t(entry.type as 'collection')}</span>
                    {d?.sourceCode ? (
                      <span className="text-xs text-fg-muted">{d.sourceCode}</span>
                    ) : null}
                  </div>
                </td>
                <td className={table.td}>
                  <span className="text-sm">{fromLabel}</span>
                </td>
                <td className={table.td}>
                  <span className="text-sm">{toLabel}</span>
                </td>
                <td className={cn(table.td, 'text-right font-semibold tabular-nums')}>
                  <Money value={entry.amount} />
                </td>
              </tr>
            );
          })}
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
  const query = useCashBookDay(slug, businessId, date);

  if (query.isPending) return <CashBookDayDetailSkeleton />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  const data = query.data;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Link
          href={`/b/${encodeURIComponent(slug)}/cashbook`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-fg-muted hover:text-fg"
        >
          <ArrowLeft aria-hidden className="size-4" />
          {t('back')}
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-fg hover:bg-surface-muted print:hidden"
        >
          <Printer aria-hidden className="size-4" />
          {t('print')}
        </button>
      </div>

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

      {/* Money In (left) & Money Out (right) — side by side, equal height */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {/* Money In */}
        <div className="flex flex-col gap-1.5">
          <h2 className="flex items-center gap-2 text-base font-semibold text-fg">
            <ArrowDownLeft aria-hidden className="size-4 text-success" />
            {t('moneyIn')}
            <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 text-sm font-bold text-success tabular-nums">
              {'+ '}
              <Money value={data.totals.in} />
            </span>
          </h2>
          <div className="min-h-0 flex-1">
            <EntryTable entries={data.entriesIn} emptyMessage={t('noEntriesIn')} />
          </div>
        </div>

        {/* Money Out */}
        <div className="flex flex-col gap-1.5">
          <h2 className="flex items-center gap-2 text-base font-semibold text-fg">
            <ArrowUpRight aria-hidden className="size-4 text-danger" />
            {t('moneyOut')}
            <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-danger/10 px-3 py-1 text-sm font-bold text-danger tabular-nums">
              {'− '}
              <Money value={data.totals.out} />
            </span>
          </h2>
          <div className="min-h-0 flex-1">
            <EntryTable entries={data.entriesOut} emptyMessage={t('noEntriesOut')} />
          </div>
        </div>
      </div>

      {/* Internal Transfers */}
      {data.internalTransfers.length > 0 ? (
        <div className="space-y-1.5">
          <h2 className="flex items-center gap-2 text-base font-semibold text-fg">
            <RefreshCw aria-hidden className="size-4 text-fg-muted" />
            {t('internalTransfers')}
            <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-3 py-1 text-sm font-bold text-fg-muted tabular-nums">
              <Money value={data.totals.methodTransferred} />
            </span>
          </h2>
          <TransferTable entries={data.internalTransfers} />
        </div>
      ) : null}
    </div>
  );
}
