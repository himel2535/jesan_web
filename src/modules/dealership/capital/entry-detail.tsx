'use client';

import {
  Ban,
  CalendarDays,
  CreditCard,
  FileText,
  Landmark,
  StickyNote,
  Users,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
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
  StatusPill,
  VoidNote,
  presentItems,
  type DetailField,
} from '@/core/ui/detail-page';
import { DetailSkeleton } from '@/core/ui/skeleton';
import { Money } from '../master-data/shared/display';
import { LoadError, Notice } from '../master-data/shared/states';
import { useCapitalEntry, useVoidCapitalEntry } from './api';
import { useBusinessDay, useMethodLabel } from './shared';
import { VoidDialog } from './void-dialog';
import type { CapitalEntry } from './types';
import { VoucherLink } from '../vouchers/voucher-link';

/** One capital entry, with the one thing the owner may do to it: void it. */
export function CapitalEntryDetail({
  slug,
  businessId,
  id,
}: {
  slug: string;
  businessId: string;
  id: string;
}) {
  const query = useCapitalEntry(slug, businessId, id);
  if (query.isPending) return <DetailSkeleton lines={4} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  return <EntryView slug={slug} businessId={businessId} entry={query.data} />;
}

function EntryView({
  slug,
  businessId,
  entry: e,
}: {
  slug: string;
  businessId: string;
  entry: CapitalEntry;
}) {
  const t = useTranslations('dealership.capital');
  const tn = useTranslations('dealership.nav');
  const tc = useTranslations('dealership.common');
  const td = useTranslations('detail');
  const format = useFormat();
  const day = useBusinessDay();
  const methodLabel = useMethodLabel();
  const canManage = useCan('capital.manage');
  const voidEntry = useVoidCapitalEntry(slug, businessId);
  const saved = useSearchParams().get('saved');
  const [notice, setNotice] = useState<string | null>(
    saved === 'created' ? t('entries.created') : null,
  );
  const [dialog, setDialog] = useState(false);
  const home = `/b/${encodeURIComponent(slug)}`;
  const when = (iso: string) => format.date(iso, { dateStyle: 'medium', timeStyle: 'short' });

  const rows: DetailField[] = [
    {
      icon: <Users />,
      label: t('entries.investor'),
      value: (
        <Link
          href={`${home}/capital/investors/${e.investor.id}`}
          prefetch={false}
          className="hover:underline"
        >
          {e.investor.name} ({e.investor.code})
        </Link>
      ),
    },
    { icon: <CalendarDays />, label: t('common.date'), value: day(e.entryDate) },
    { icon: <CreditCard />, label: t('common.method'), value: methodLabel(e.method, e.account) },
    { icon: <FileText />, label: t('entries.reference'), value: e.reference ?? '—' },
    { icon: <StickyNote />, label: t('common.note'), value: e.note ?? '—' },
  ];

  return (
    <DetailPage>
      <Breadcrumbs
        homeHref={home}
        items={[
          { label: tn('capital'), href: `${home}/capital` },
          { label: t('tabs.entries'), href: `${home}/capital/entries` },
          { label: e.code },
        ]}
      />
      <DetailHero
        icon={<Landmark />}
        title={t('entries.detailTitle', { code: e.code })}
        subtitle={t(`entries.kinds.${e.kind}`)}
        status={
          <StatusPill tone={e.status === 'void' ? 'danger' : 'success'}>
            {t(`status.${e.status}`)}
          </StatusPill>
        }
        moreItems={
          e.status === 'active' && canManage
            ? presentItems([
                {
                  key: 'void',
                  label: t('actions.void'),
                  icon: <Ban aria-hidden className="size-4" />,
                  tone: 'danger',
                  onSelect: () => setDialog(true),
                },
              ])
            : []
        }
        extra={<VoucherLink slug={slug} path={`capital/entries/${e.id}`} code={e.code} />}
      />
      <Notice>{notice}</Notice>
      {e.status === 'void' ? (
        <VoidNote
          title={t('common.voidedTitle')}
          byline={
            e.voidedBy && e.voidedAt
              ? t('common.voidedBy', { name: e.voidedBy.name, date: when(e.voidedAt) })
              : null
          }
          reasonLabel={t('common.voidReason')}
          reason={e.voidReason}
        />
      ) : null}
      <DetailStats>
        <DetailStat
          emphasis
          hue={e.kind === 'investment' ? 'green' : 'orange'}
          icon={<Wallet />}
          label={t('common.amount')}
          value={<Money value={e.amount} className="font-semibold" />}
        />
      </DetailStats>
      <DetailSections>
        <DetailSection icon={<Landmark />} title={tc('sections.info')} rows={rows} />
      </DetailSections>
      <DetailMeta
        items={[
          td('createdBy', { name: e.createdBy.name }),
          td('createdOn', { date: when(e.createdAt) }),
        ]}
      />
      {dialog ? (
        <VoidDialog
          title={t('entries.void.title', { code: e.code })}
          confirmLabel={t('entries.void.confirm')}
          doneMessage={t('entries.void.done')}
          pending={voidEntry.isPending}
          run={(reason) => voidEntry.mutateAsync({ id: e.id, reason })}
          onClose={() => setDialog(false)}
          onDone={(message) => (setDialog(false), setNotice(message))}
        >
          <p>{t(`entries.void.body.${e.kind}`)}</p>
        </VoidDialog>
      ) : null}
    </DetailPage>
  );
}
