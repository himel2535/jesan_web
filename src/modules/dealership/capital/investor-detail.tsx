'use client';

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Building2,
  CalendarDays,
  MapPin,
  Pencil,
  Phone,
  Power,
  PowerOff,
  Scale,
  StickyNote,
  UserRound,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { useCan } from '@/core/auth/can';
import { useFormat } from '@/core/i18n/use-format';
import {
  Breadcrumbs,
  DetailHero,
  DetailMeta,
  DetailPage,
  DetailSection,
  DetailSections,
  DetailStat,
  DetailStats,
  ItemButton,
  StatusPill,
  presentItems,
  type DetailField,
} from '@/core/ui/detail-page';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { DetailSkeleton, ListSkeleton } from '@/core/ui/skeleton';
import { Money, useNameOf } from '../master-data/shared/display';
import { LoadError, Notice } from '../master-data/shared/states';
import {
  useBusinessInvestor,
  useCapitalEntries,
  useFundTransfers,
  useInvestor,
  useUpdateInvestor,
} from './api';
import { StatusText, useBusinessDay, useMethodLabel } from './shared';
import { flowClass } from './ui';
import { VoidDialog } from './void-dialog';
import type { Investor } from './types';
import { StatementPrintLink } from '../statements/print-link';

/** A recorded investor: their figures, details and every entry made in their name. */
export function InvestorDetail({
  slug,
  businessId,
  id,
}: {
  slug: string;
  businessId: string;
  id: string;
}) {
  const query = useInvestor(slug, businessId, id);
  if (query.isPending) return <DetailSkeleton lines={4} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  return (
    <InvestorView slug={slug} businessId={businessId} investor={query.data}>
      <InvestorEntries slug={slug} businessId={businessId} investorId={query.data.id ?? id} />
    </InvestorView>
  );
}

/** Another business of the owner that sent money here: its figures and every transfer. */
export function BusinessInvestorDetail({
  slug,
  businessId,
  businessSlug,
}: {
  slug: string;
  businessId: string;
  businessSlug: string;
}) {
  const query = useBusinessInvestor(slug, businessId, businessSlug);
  if (query.isPending) return <DetailSkeleton lines={4} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  return (
    <InvestorView slug={slug} businessId={businessId} investor={query.data}>
      <BusinessTransfers slug={slug} businessId={businessId} businessSlug={businessSlug} />
    </InvestorView>
  );
}

function InvestorView({
  slug,
  businessId,
  investor: v,
  children,
}: {
  slug: string;
  businessId: string;
  investor: Investor;
  children: ReactNode;
}) {
  const t = useTranslations('dealership.capital');
  const ti = useTranslations('dealership.capital.investors');
  const tn = useTranslations('dealership.nav');
  const td = useTranslations('detail');
  const format = useFormat();
  const nameOf = useNameOf();
  const day = useBusinessDay();
  const canManage = useCan('capital.manage');
  const update = useUpdateInvestor(slug, businessId);
  const saved = useSearchParams().get('saved');
  const [notice, setNotice] = useState<string | null>(
    saved === 'created' ? ti('created') : saved === 'updated' ? ti('updated') : null,
  );
  const [dialog, setDialog] = useState(false);
  const home = `/b/${encodeURIComponent(slug)}`;
  const base = `${home}/capital/investors`;
  const isBusiness = v.type === 'business';
  const name = isBusiness && v.business ? nameOf(v.business) : v.name;
  const when = (iso: string) => format.date(iso, { dateStyle: 'medium', timeStyle: 'short' });

  const rows: DetailField[] = isBusiness
    ? [
        {
          icon: <Building2 />,
          label: ti('columns.type'),
          value: ti('businessNote'),
        },
        {
          icon: <CalendarDays />,
          label: ti('columns.last'),
          value: v.lastEntryDate ? day(v.lastEntryDate) : '—',
        },
      ]
    : [
        { icon: <Phone />, label: ti('fields.phone'), value: v.phone ?? '—' },
        { icon: <MapPin />, label: ti('fields.address'), value: v.address ?? '—' },
        { icon: <StickyNote />, label: ti('fields.note'), value: v.note ?? '—' },
        {
          icon: <CalendarDays />,
          label: ti('columns.last'),
          value: v.lastEntryDate ? day(v.lastEntryDate) : '—',
        },
      ];

  const switchOff = v.isActive;
  const more =
    !isBusiness && canManage && v.id
      ? presentItems([
          {
            key: 'toggle',
            label: switchOff ? ti('deactivate.action') : ti('reactivate.action'),
            icon: switchOff ? (
              <PowerOff aria-hidden className="size-4" />
            ) : (
              <Power aria-hidden className="size-4" />
            ),
            tone: switchOff ? 'danger' : undefined,
            onSelect: () => setDialog(true),
          },
        ])
      : [];

  return (
    <DetailPage>
      <Breadcrumbs
        homeHref={home}
        items={[
          { label: tn('capital'), href: `${home}/capital` },
          { label: t('tabs.investors'), href: base },
          { label: name },
        ]}
      />
      <DetailHero
        icon={isBusiness ? <Building2 /> : <UserRound />}
        title={name}
        subtitle={
          v.code ? (
            <>
              {ti('columns.code')}: <span className="font-mono">{v.code}</span>
            </>
          ) : (
            ti('types.business')
          )
        }
        status={
          <StatusPill tone={v.isActive ? 'success' : 'danger'}>
            {v.isActive ? ti('active') : ti('inactive')}
          </StatusPill>
        }
        primaryAction={
          !isBusiness && canManage && v.id ? (
            <ItemButton
              item={{
                key: 'edit',
                label: ti('edit'),
                href: `${base}/${v.id}/edit`,
                icon: <Pencil aria-hidden className="size-4" />,
              }}
            />
          ) : null
        }
        extra={
          <StatementPrintLink
            href={
              isBusiness && v.business
                ? `${base}/from-business/${v.business.slug}/print`
                : `${base}/${v.id}/print`
            }
          />
        }
        moreItems={more}
      />
      <Notice>{notice}</Notice>
      <DetailStats>
        <DetailStat
          emphasis
          icon={<Scale />}
          label={ti('columns.net')}
          value={<Money value={v.net} className="font-semibold" />}
        />
        <DetailStat
          hue="green"
          icon={<ArrowDownToLine />}
          label={ti('stats.invested', { count: v.timesInvested })}
          value={<Money value={v.totalInvested} />}
        />
        <DetailStat
          hue="orange"
          icon={<ArrowUpFromLine />}
          label={ti('stats.withdrawn', { count: v.timesWithdrawn })}
          value={<Money value={v.totalWithdrawn} />}
        />
        {isBusiness && v.capitalNet !== null ? (
          <DetailStat
            hue="purple"
            icon={<Users />}
            label={ti('stats.capitalNet')}
            value={<Money value={v.capitalNet} />}
          />
        ) : null}
        {isBusiness && v.loanNet !== null ? (
          <DetailStat
            hue="purple"
            icon={<Users />}
            label={ti('stats.loanNet')}
            value={<Money value={v.loanNet} />}
          />
        ) : null}
      </DetailStats>
      <DetailSections>
        <DetailSection icon={<UserRound />} title={ti('detailSection')} rows={rows} />
      </DetailSections>
      {children}
      {v.createdAt ? <DetailMeta items={[td('createdOn', { date: when(v.createdAt) })]} /> : null}
      {dialog && v.id ? (
        <VoidDialog
          title={ti(switchOff ? 'deactivate.title' : 'reactivate.title', { name })}
          confirmLabel={ti(switchOff ? 'deactivate.confirm' : 'reactivate.confirm')}
          doneMessage={ti(switchOff ? 'deactivate.done' : 'reactivate.done')}
          pending={update.isPending}
          run={(reason) =>
            update.mutateAsync({ id: v.id ?? '', patch: { isActive: !switchOff, reason } })
          }
          onClose={() => setDialog(false)}
          onDone={(message) => (setDialog(false), setNotice(message))}
        >
          <p>{ti(switchOff ? 'deactivate.body' : 'reactivate.body')}</p>
        </VoidDialog>
      ) : null}
    </DetailPage>
  );
}

function SectionShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h2 className="text-base font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/** Every capital entry made in this investor's name, 10 per page, newest first. */
function InvestorEntries({
  slug,
  businessId,
  investorId,
}: {
  slug: string;
  businessId: string;
  investorId: string;
}) {
  const t = useTranslations('dealership.capital');
  const ti = useTranslations('dealership.capital.investors');
  const day = useBusinessDay();
  const methodLabel = useMethodLabel();
  const page = parsePageParam(useSearchParams().get('page'));
  const query = useCapitalEntries(slug, businessId, { investorId, page });
  const base = `/b/${encodeURIComponent(slug)}/capital/entries`;

  return (
    <SectionShell title={ti('entriesTitle')}>
      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <p className="rounded-card border border-border bg-surface p-2 text-sm text-fg-muted">
          {ti('entriesEmpty')}
        </p>
      ) : (
        <>
          <ul className="divide-y divide-border rounded-card border border-border bg-surface">
            {query.data.items.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <div className="min-w-0">
                  <Link
                    href={`${base}/${entry.id}`}
                    prefetch={false}
                    className="font-mono font-medium hover:underline"
                  >
                    {entry.code}
                  </Link>
                  <p className="text-xs text-fg-muted">
                    {day(entry.entryDate)} · {t(`entries.kinds.${entry.kind}`)} ·{' '}
                    {methodLabel(entry.method, entry.account)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-sm">
                  <Money
                    value={entry.amount}
                    className={flowClass[entry.kind === 'investment' ? 'in' : 'out']}
                  />
                  <StatusText status={entry.status} />
                </div>
              </li>
            ))}
          </ul>
          <Pagination totalItems={query.data.total} pageSize={query.data.pageSize || PAGE_SIZE} />
        </>
      )}
    </SectionShell>
  );
}

/** Every capital or loan transfer between this business and that one, 10 per page. */
function BusinessTransfers({
  slug,
  businessId,
  businessSlug,
}: {
  slug: string;
  businessId: string;
  businessSlug: string;
}) {
  const t = useTranslations('dealership.capital');
  const ti = useTranslations('dealership.capital.investors');
  const day = useBusinessDay();
  const methodLabel = useMethodLabel();
  const page = parsePageParam(useSearchParams().get('page'));
  const query = useFundTransfers(slug, businessId, { counterpart: businessSlug, page });
  const base = `/b/${encodeURIComponent(slug)}/capital/transfers`;

  return (
    <SectionShell title={ti('transfersTitle')}>
      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <p className="rounded-card border border-border bg-surface p-2 text-sm text-fg-muted">
          {ti('transfersEmpty')}
        </p>
      ) : (
        <>
          <ul className="divide-y divide-border rounded-card border border-border bg-surface">
            {query.data.items.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <div className="min-w-0">
                  <Link
                    href={`${base}/${x.id}`}
                    prefetch={false}
                    className="font-mono font-medium hover:underline"
                  >
                    {x.code}
                  </Link>
                  <p className="text-xs text-fg-muted">
                    {day(x.entryDate)} · {t(`transfers.sides.${x.side}`)} ·{' '}
                    {t(`transfers.kinds.${x.kind}`)} · {methodLabel(x.method, x.account)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-sm">
                  <Money value={x.amount} className={flowClass[x.side]} />
                  <StatusText status={x.status} />
                </div>
              </li>
            ))}
          </ul>
          <Pagination totalItems={query.data.total} pageSize={query.data.pageSize || PAGE_SIZE} />
        </>
      )}
    </SectionShell>
  );
}
