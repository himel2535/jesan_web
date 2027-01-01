'use client';

import {
  ArrowDownCircle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpCircle,
  ArrowUpRight,
  Printer,
  RefreshCw,
  Scale,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useFormat } from '@/core/i18n/use-format';
import { cn } from '@/core/ui/cn';
import { CardList, MobileCard } from '@/core/ui/mobile-card';
import { useIsDesktop } from '@/core/ui/use-media-query';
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

const TONE = {
  in: {
    icon: ArrowDownCircle,
    head: 'bg-[var(--dash-green-card-bg)]',
    mark: 'text-[var(--dash-success)]',
  },
  out: {
    icon: ArrowUpCircle,
    head: 'bg-[var(--dash-pink-card-bg)]',
    mark: 'text-[var(--dash-danger)]',
  },
  transfer: {
    icon: RefreshCw,
    head: 'bg-[var(--dash-blue-card-bg)]',
    mark: 'text-[var(--dash-blue-accent)]',
  },
} as const;

const CELL = 'px-3 py-1.5 text-left';

function useTime() {
  const format = useFormat();
  return (iso: string) => format.date(iso, { hour: '2-digit', minute: '2-digit', hour12: true });
}

function Panel({
  tone,
  title,
  total,
  children,
}: {
  tone: keyof typeof TONE;
  title: string;
  total: string;
  children: ReactNode;
}) {
  const t = useTranslations('dealership.cashBook.dayDetail');
  const { icon: Icon, head, mark } = TONE[tone];
  return (
    <section
      aria-label={title}
      className="dash-scope flex min-w-0 flex-col overflow-hidden rounded-card border border-[var(--dash-border)]"
    >
      <h3 className={cn('flex items-center gap-2 px-3 py-2 text-sm font-semibold', head)}>
        <Icon aria-hidden className={cn('size-4', mark)} />
        {title}
      </h3>
      {children}
      <p className={cn('mt-auto flex justify-between gap-1.5 px-3 py-2 text-sm font-bold', head)}>
        <span>{t('total')}</span>
        <Money value={total} />
      </p>
    </section>
  );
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
  const time = useTime();
  const isBn = useLocale() === 'bn';
  const isDesktop = useIsDesktop();
  // A salary payment is booked as an ordinary expense, so its own type label would just say
  // "Expense"; show "Salary" instead, the way the party column already shows the employee.
  const typeLabel = (entry: CashBookDayEntry) =>
    entry.details?.isSalary ? t('salary') : t(entry.type as 'collection');

  if (entries.length === 0) {
    return (
      <p className="px-3 py-3 text-center text-sm text-[var(--dash-fg-muted)]">{emptyMessage}</p>
    );
  }

  if (!isDesktop) {
    return (
      <CardList className="p-2">
        {entries.map((entry) => {
          const d = entry.details;
          const code = d?.sourceCode ?? entry.code;
          const type = `${typeLabel(entry)}${d?.isFreight ? ` (${t('freight')})` : ''}`;
          const party = nameSource(entry, isBn);
          return (
            <MobileCard
              key={entry.id}
              title={party ?? type}
              meta={[time(entry.createdAt), party ? type : null, code].filter(Boolean).join(' · ')}
              facts={[
                {
                  label: t('method'),
                  value: entry.method ? methodLabel(entry.method, entry.account) : '—',
                },
                { label: t('amount'), value: <Money value={entry.amount} />, emphasis: true },
              ]}
            />
          );
        })}
      </CardList>
    );
  }

  return (
    <div className="relative overflow-x-auto">
      <table className="w-full text-[13px]">
        <thead className="bg-tint-sky text-xs text-fg">
          <tr className="border-b border-[var(--dash-border)]">
            <th scope="col" className={cn(CELL, 'font-medium whitespace-nowrap')}>
              {t('time')}
            </th>
            <th scope="col" className={cn(CELL, 'font-medium')}>
              {t('type')}
            </th>
            <th scope="col" className={cn(CELL, 'font-medium')}>
              {t('party')}
            </th>
            <th scope="col" className={cn(CELL, 'font-medium')}>
              {t('method')}
            </th>
            <th scope="col" className="px-3 py-1.5 text-right font-medium">
              {t('amount')}
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => {
            const d = entry.details;
            const code = d?.sourceCode ?? entry.code;
            return (
              <tr key={entry.id} className="border-b border-[var(--dash-border)]">
                <td className={cn(CELL, 'whitespace-nowrap')}>{time(entry.createdAt)}</td>
                <td className={CELL}>
                  {typeLabel(entry)}
                  {d?.isFreight ? ` (${t('freight')})` : ''}
                  {code ? (
                    <span className="block font-mono text-xs text-[var(--dash-fg-muted)]">
                      {code}
                    </span>
                  ) : null}
                </td>
                <td className={CELL}>{nameSource(entry, isBn) ?? '—'}</td>
                <td className={CELL}>
                  {entry.method ? methodLabel(entry.method, entry.account) : '—'}
                </td>
                <td className="px-3 py-1.5 text-right whitespace-nowrap">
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
  const time = useTime();
  const isDesktop = useIsDesktop();

  const ends = (entry: CashBookDayEntry) => {
    const d = entry.details;
    const own = entry.method ? methodLabel(entry.method, entry.account) : '—';
    const from = d?.fromMethod
      ? methodLabel(d.fromMethod, d.fromAccount ?? null)
      : entry.direction === 'out'
        ? own
        : '—';
    const to = d?.toMethod
      ? methodLabel(d.toMethod, d.toAccount ?? null)
      : entry.direction === 'in'
        ? own
        : '—';
    return { from, to };
  };

  if (!isDesktop) {
    return (
      <CardList className="p-2">
        {entries.map((entry) => {
          const { from, to } = ends(entry);
          return (
            <MobileCard
              key={entry.id}
              title={t(entry.type as 'collection')}
              meta={[time(entry.createdAt), entry.details?.sourceCode].filter(Boolean).join(' · ')}
              facts={[
                { label: t('transferFrom'), value: from },
                { label: t('transferTo'), value: to },
                { label: t('amount'), value: <Money value={entry.amount} />, emphasis: true },
              ]}
            />
          );
        })}
      </CardList>
    );
  }

  return (
    <div className="relative overflow-x-auto">
      <table className="w-full text-[13px]">
        <thead className="bg-tint-sky text-xs text-fg">
          <tr className="border-b border-[var(--dash-border)]">
            <th scope="col" className={cn(CELL, 'font-medium whitespace-nowrap')}>
              {t('time')}
            </th>
            <th scope="col" className={cn(CELL, 'font-medium')}>
              {t('type')}
            </th>
            <th scope="col" className={cn(CELL, 'font-medium')}>
              {t('transferFrom')}
            </th>
            <th scope="col" className={cn(CELL, 'font-medium')}>
              {t('transferTo')}
            </th>
            <th scope="col" className="px-3 py-1.5 text-right font-medium">
              {t('amount')}
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => {
            const d = entry.details;
            const { from: fromLabel, to: toLabel } = ends(entry);
            return (
              <tr key={entry.id} className="border-b border-[var(--dash-border)]">
                <td className={cn(CELL, 'whitespace-nowrap')}>{time(entry.createdAt)}</td>
                <td className={CELL}>
                  {t(entry.type as 'collection')}
                  {d?.sourceCode ? (
                    <span className="block font-mono text-xs text-[var(--dash-fg-muted)]">
                      {d.sourceCode}
                    </span>
                  ) : null}
                </td>
                <td className={CELL}>{fromLabel}</td>
                <td className={CELL}>{toLabel}</td>
                <td className="px-3 py-1.5 text-right whitespace-nowrap">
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

      <div className="grid items-stretch gap-1.5 lg:grid-cols-2">
        <Panel tone="in" title={t('moneyIn')} total={data.totals.in}>
          <EntryTable entries={data.entriesIn} emptyMessage={t('noEntriesIn')} />
        </Panel>
        <Panel tone="out" title={t('moneyOut')} total={data.totals.out}>
          <EntryTable entries={data.entriesOut} emptyMessage={t('noEntriesOut')} />
        </Panel>
      </div>

      {data.internalTransfers.length > 0 ? (
        <Panel tone="transfer" title={t('internalTransfers')} total={data.totals.methodTransferred}>
          <TransferTable entries={data.internalTransfers} />
        </Panel>
      ) : null}
    </div>
  );
}
