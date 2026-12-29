'use client';

import {
  CalendarDays,
  ClipboardList,
  CreditCard,
  FileText,
  HandCoins,
  PackageCheck,
  StickyNote,
  Truck,
  User,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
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
  VoidNote,
  type DetailField,
} from '@/core/ui/detail-page';
import { Money, useNameOf } from '../../master-data/shared/display';
import { LoadError, Notice } from '../../master-data/shared/states';
import { useCollection } from '../api';
import { DetailSkeleton } from '../skeletons';
import { DocumentPill, useBusinessDay, useMethodLabel } from '../shared';
import { useSalePlaceRows } from '../sr';
import { PrintLink } from '../print/shared';
import type { Collection } from '../types';
import { useCollectionActions } from './collection-actions';

const linkClass = 'text-[var(--dash-primary)] hover:underline';

/** One collection, with the actions the user may take on it. */
export function CollectionDetail({
  slug,
  businessId,
  id,
}: {
  slug: string;
  businessId: string;
  id: string;
}) {
  const query = useCollection(slug, businessId, id);
  if (query.isPending) return <DetailSkeleton lines={4} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  return <CollectionView slug={slug} businessId={businessId} collection={query.data} />;
}

function CollectionView({
  slug,
  businessId,
  collection: c,
}: {
  slug: string;
  businessId: string;
  collection: Collection;
}) {
  const t = useTranslations('dealership.sales.collections');
  const tp = useTranslations('dealership.sales.print');
  const tc = useTranslations('dealership.sales.common');
  const tn = useTranslations('dealership.nav');
  const tdc = useTranslations('dealership.common');
  const td = useTranslations('detail');
  const format = useFormat();
  const nameOf = useNameOf();
  const day = useBusinessDay();
  const methodLabel = useMethodLabel();
  const saved = useSearchParams().get('saved');
  const [notice, setNotice] = useState<string | null>(
    saved === 'created' ? t('form.created') : null,
  );
  const actions = useCollectionActions({ slug, businessId, collection: c, onDone: setNotice });
  const base = `/b/${encodeURIComponent(slug)}`;
  const when = (iso: string) => format.date(iso, { dateStyle: 'medium', timeStyle: 'short' });

  const salePlaceRows = useSalePlaceRows();
  const rows: DetailField[] = [
    { icon: <CalendarDays />, label: t('collectionDate'), value: day(c.collectionDate) },
    {
      icon: <User />,
      label: tc('customer'),
      value: (
        <Link href={`${base}/customers/${c.customer.id}`} prefetch={false} className={linkClass}>
          {nameOf(c.customer)}
        </Link>
      ),
    },
    { icon: <CreditCard />, label: t('method'), value: methodLabel(c.method, c.account) },
    {
      icon: <ClipboardList />,
      label: tc('order'),
      value: c.order ? (
        <Link
          href={`${base}/sales/${c.order.id}`}
          prefetch={false}
          className={`font-mono ${linkClass}`}
        >
          {c.order.code}
        </Link>
      ) : (
        t('againstOrderNone')
      ),
    },
    {
      icon: <Truck />,
      label: t('freightAmount'),
      value: <Money value={c.freightAmount} />,
    },
    {
      icon: <PackageCheck />,
      label: t('deliveryOf'),
      value: c.delivery ? (
        <Link
          href={`${base}/deliveries/${c.delivery.id}`}
          prefetch={false}
          className={`font-mono ${linkClass}`}
        >
          {c.delivery.code}
        </Link>
      ) : (
        '—'
      ),
    },
    { icon: <FileText />, label: t('reference'), value: c.reference ?? '—' },
    { icon: <StickyNote />, label: tc('note'), value: c.note ?? '—' },
    ...salePlaceRows(c),
  ];

  return (
    <DetailPage>
      <Breadcrumbs
        homeHref={base}
        items={[{ label: tn('collections'), href: `${base}/collections` }, { label: c.code }]}
      />
      <DetailHero
        icon={<HandCoins />}
        title={t('detail.title', { code: c.code })}
        subtitle={nameOf(c.customer)}
        status={<DocumentPill status={c.status} />}
        extra={
          <PrintLink
            href={`${base}/collections/${c.id}/receipt`}
            label={tp('printReceipt')}
            ariaLabel={tp('printReceiptFor', { code: c.code })}
          />
        }
        primaryAction={actions.correctItem ? <ItemButton item={actions.correctItem} /> : null}
        moreItems={actions.otherItems}
      />
      <Notice>{notice}</Notice>
      {c.status === 'void' ? (
        <VoidNote
          title={tc('voidedTitle')}
          byline={
            c.voidedBy && c.voidedAt
              ? tc('voidedBy', { name: c.voidedBy.name, date: when(c.voidedAt) })
              : null
          }
          reasonLabel={tc('voidReason')}
          reason={c.voidReason}
        />
      ) : null}
      <DetailStats>
        <DetailStat
          emphasis
          icon={<Wallet />}
          hue="green"
          label={tc('amount')}
          value={<Money value={c.amount} className="font-semibold" />}
          note={methodLabel(c.method, c.account)}
        />
      </DetailStats>
      <DetailSections>
        <DetailSection icon={<HandCoins />} title={tdc('sections.info')} rows={rows} />
      </DetailSections>
      <DetailMeta
        items={[
          td('createdBy', { name: c.createdBy.name }),
          td('createdOn', { date: when(c.createdAt) }),
        ]}
      />
      {actions.dialogs}
    </DetailPage>
  );
}
