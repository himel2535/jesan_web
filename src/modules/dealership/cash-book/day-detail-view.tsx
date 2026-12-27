'use client';

import { ArrowDownLeft, ArrowLeft, ArrowUpRight, RefreshCw, Scale, Wallet } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { cn } from '@/core/ui/cn';
import { table } from '@/core/ui/list';
import { Money } from '../master-data/shared/display';
import { LoadError } from '../master-data/shared/states';
import { SummaryTile, SummaryTileGrid } from '../dashboard/summary-tile';
import { useCashBookDay } from '../expenses/api';
import { useMethodLabel } from '../expenses/shared';
import { ListSkeleton } from '../expenses/skeletons';
import type { CashBookDayEntry } from '../expenses/types';

function formatTime(isoString: string): string {
  const d = new Date(isoString);
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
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
    return <p className="py-6 text-center text-sm text-fg-muted">{emptyMessage}</p>;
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
              {t('typeCode')}
            </th>
            <th scope="col" className={table.th}>
              {t('party')}
            </th>
            <th scope="col" className={table.th}>
              {t('category')}
            </th>
            <th scope="col" className={table.th}>
              {t('noteRefPaper')}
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
            const partyName =
              (isBn ? d?.partyNameBn : null) ?? d?.partyNameEn ?? null;
            const categoryOrReason =
              d?.categoryNameEn || d?.categoryNameBn
                ? isBn
                  ? d.categoryNameBn
                  : d.categoryNameEn
                : d?.isFreight
                  ? t('freight')
                  : null;
            const noteRefParts: string[] = [];
            if (entry.note) noteRefParts.push(entry.note);
            if (d?.reference) noteRefParts.push(d.reference);
            if (d?.proofNote) noteRefParts.push(d.proofNote);
            if (d?.supplierReference) noteRefParts.push(d.supplierReference);

            return (
              <tr key={entry.id} className={table.row}>
                <td className={cn(table.td, 'text-xs whitespace-nowrap tabular-nums')}>
                  {formatTime(entry.createdAt)}
                </td>
                <td className={table.td}>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium">{t(entry.type as 'collection')}</span>
                    {(d?.sourceCode ?? entry.code) ? (
                      <span className="text-xs text-fg-muted">{d?.sourceCode ?? entry.code}</span>
                    ) : null}
                  </div>
                </td>
                <td className={table.td}>
                  <span className="text-sm font-medium">{partyName ?? '—'}</span>
                </td>
                <td className={table.td}>
                  <span className="text-sm">{categoryOrReason ?? '—'}</span>
                </td>
                <td className={cn(table.td, 'max-w-[220px]')}>
                  {noteRefParts.length > 0 ? (
                    <div className="flex flex-col gap-0.5">
                      {noteRefParts.map((part, i) => (
                        <span key={i} className="text-xs break-words text-fg-muted">
                          {part}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs text-fg-muted">—</span>
                  )}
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
              {t('time')}
            </th>
            <th scope="col" className={table.th}>
              {t('typeCode')}
            </th>
            <th scope="col" className={table.th}>
              {t('transferFrom')}
            </th>
            <th scope="col" className={table.th}>
              {t('transferTo')}
            </th>
            <th scope="col" className={table.th}>
              {t('noteRefPaper')}
            </th>
            <th scope="col" className={cn(table.th, 'text-right')}>
              {t('amount')}
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => {
            const d = entry.details;
            const noteRefParts: string[] = [];
            if (entry.note) noteRefParts.push(entry.note);
            if (d?.reference) noteRefParts.push(d.reference);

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
                <td className={cn(table.td, 'text-xs whitespace-nowrap tabular-nums')}>
                  {formatTime(entry.createdAt)}
                </td>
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
                <td className={cn(table.td, 'max-w-[200px]')}>
                  {noteRefParts.length > 0 ? (
                    <div className="flex flex-col gap-0.5">
                      {noteRefParts.map((part, i) => (
                        <span key={i} className="text-xs break-words text-fg-muted">
                          {part}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs text-fg-muted">—</span>
                  )}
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

      {/* Money In */}
      <div className="space-y-1.5">
        <h2 className="flex items-center gap-2 text-base font-semibold text-fg">
          <ArrowDownLeft aria-hidden className="size-4 text-success" />
          {t('moneyIn')}
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 text-sm font-bold text-success tabular-nums">
            {'+ '}
            <Money value={data.totals.in} />
          </span>
        </h2>
        <EntryTable entries={data.entriesIn} emptyMessage={t('noEntriesIn')} />
      </div>

      {/* Money Out */}
      <div className="space-y-1.5">
        <h2 className="flex items-center gap-2 text-base font-semibold text-fg">
          <ArrowUpRight aria-hidden className="size-4 text-danger" />
          {t('moneyOut')}
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-danger/10 px-3 py-1 text-sm font-bold text-danger tabular-nums">
            {'− '}
            <Money value={data.totals.out} />
          </span>
        </h2>
        <EntryTable entries={data.entriesOut} emptyMessage={t('noEntriesOut')} />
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
