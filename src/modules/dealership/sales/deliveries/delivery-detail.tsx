'use client';

import {
  Boxes,
  CalendarDays,
  CircleDollarSign,
  ClipboardList,
  Hash,
  HandCoins,
  StickyNote,
  Truck,
  User,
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
  detailTable,
  type DetailField,
} from '@/core/ui/detail-page';
import { Money, useNameOf } from '../../master-data/shared/display';
import { LoadError, Notice } from '../../master-data/shared/states';
import { useDelivery } from '../api';
import { DetailSkeleton } from '../skeletons';
import { DocumentPill, ProductName, useBusinessDay, useUnitInfo } from '../shared';
import { useSalePlaceRows } from '../sr';
import { PrintLink } from '../print/shared';
import type { Delivery } from '../types';
import { useDeliveryActions } from './delivery-actions';

const linkClass = 'text-[var(--dash-primary)] hover:underline';

/** One delivery with its lines; prices only when the API sends them. */
export function DeliveryDetail({
  slug,
  businessId,
  id,
}: {
  slug: string;
  businessId: string;
  id: string;
}) {
  const query = useDelivery(slug, businessId, id);
  if (query.isPending) return <DetailSkeleton lines={5} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  return <DeliveryView slug={slug} businessId={businessId} delivery={query.data} />;
}

function DeliveryView({
  slug,
  businessId,
  delivery: d,
}: {
  slug: string;
  businessId: string;
  delivery: Delivery;
}) {
  const t = useTranslations('dealership.sales.deliveries');
  const tp = useTranslations('dealership.sales.print');
  const tc = useTranslations('dealership.sales.common');
  const tn = useTranslations('dealership.nav');
  const tdc = useTranslations('dealership.common');
  const td = useTranslations('detail');
  const format = useFormat();
  const nameOf = useNameOf();
  const day = useBusinessDay();
  const units = useUnitInfo(slug, businessId);
  const saved = useSearchParams().get('saved');
  const [notice, setNotice] = useState<string | null>(
    saved === 'created' ? t('form.created') : null,
  );
  const actions = useDeliveryActions({ slug, businessId, delivery: d, onDone: setNotice });
  const base = `/b/${encodeURIComponent(slug)}`;
  const showPrices = d.items.some((i) => 'unitPrice' in i);
  const when = (iso: string) => format.date(iso, { dateStyle: 'medium', timeStyle: 'short' });

  const salePlaceRows = useSalePlaceRows();
  const rows: DetailField[] = [
    { icon: <CalendarDays />, label: t('deliveryDate'), value: day(d.deliveryDate) },
    {
      icon: <ClipboardList />,
      label: tc('order'),
      value: (
        <Link
          href={`${base}/sales/${d.order.id}`}
          prefetch={false}
          className={`font-mono ${linkClass}`}
        >
          {d.order.code}
        </Link>
      ),
    },
    {
      icon: <User />,
      label: tc('customer'),
      value: (
        <Link href={`${base}/customers/${d.customer.id}`} prefetch={false} className={linkClass}>
          {nameOf(d.customer)}
        </Link>
      ),
    },
    { icon: <Truck />, label: t('transportReference'), value: d.transportReference ?? '—' },
    ...(d.freightCollected !== undefined
      ? [
          {
            icon: <HandCoins />,
            label: t('freightCollected'),
            value: <Money value={d.freightCollected} />,
          },
        ]
      : []),
    { icon: <StickyNote />, label: tc('note'), value: d.note ?? '—' },
    ...salePlaceRows(d),
  ];

  return (
    <DetailPage>
      <Breadcrumbs
        homeHref={base}
        items={[{ label: tn('deliveries'), href: `${base}/deliveries` }, { label: d.code }]}
      />
      <DetailHero
        icon={<Truck />}
        title={t('detail.title', { code: d.code })}
        subtitle={nameOf(d.customer)}
        status={<DocumentPill status={d.status} />}
        extra={
          <PrintLink
            href={`${base}/deliveries/${d.id}/invoice`}
            label={tp('printInvoice')}
            ariaLabel={tp('printInvoiceFor', { code: d.code })}
          />
        }
        primaryAction={actions.correctItem ? <ItemButton item={actions.correctItem} /> : null}
        moreItems={actions.otherItems}
      />
      <Notice>{notice}</Notice>
      {/* Only sent with customer.due.view; in warn mode the delivery still happened. */}
      {d.creditLimitExceeded ? (
        <p
          role="note"
          className="rounded-card border border-[var(--dash-warning)] bg-[var(--dash-orange-card-bg)] px-2 py-1.5 text-sm text-[var(--dash-fg)]"
        >
          {t('creditWarning')}
        </p>
      ) : null}
      {d.status === 'void' ? (
        <VoidNote
          title={tc('voidedTitle')}
          byline={
            d.voidedBy && d.voidedAt
              ? tc('voidedBy', { name: d.voidedBy.name, date: when(d.voidedAt) })
              : null
          }
          reasonLabel={tc('voidReason')}
          reason={d.voidReason}
        />
      ) : null}
      <DetailStats>
        <DetailStat
          emphasis={d.totalAmount === undefined}
          icon={<Boxes />}
          label={tc('totalQuantity')}
          value={format.quantity(d.totalQuantity)}
        />
        {d.totalAmount !== undefined ? (
          <DetailStat
            emphasis
            icon={<CircleDollarSign />}
            hue="green"
            label={tc('totalAmount')}
            value={<Money value={d.totalAmount} className="font-semibold" />}
          />
        ) : null}
        <DetailStat
          icon={<Hash />}
          hue="purple"
          label={t('detail.items')}
          value={format.number(d.items.length)}
        />
      </DetailStats>
      <DetailSections>
        <DetailSection icon={<Truck />} title={tdc('sections.info')} rows={rows} />
      </DetailSections>
      <DetailSection icon={<Boxes />} title={t('detail.items')}>
        <div className={detailTable.wrap}>
          <table className={detailTable.table}>
            <thead className={detailTable.head}>
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  {tc('product')}
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  {tc('quantity')}
                </th>
                {showPrices ? (
                  <>
                    <th scope="col" className="px-4 py-3 text-right font-medium">
                      {tc('unitPrice')}
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-medium">
                      {tc('lineTotal')}
                    </th>
                  </>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {d.items.map((item) => (
                <tr key={item.id} className={detailTable.row}>
                  <th scope="row" className="px-4 py-3 font-medium">
                    <ProductName product={item.product} name={nameOf(item.product)} />{' '}
                    <span className="text-xs text-[var(--dash-fg-muted)]">
                      ({units.nameOf(item.product.unitKey)})
                    </span>
                  </th>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {format.quantity(item.quantity)}
                  </td>
                  {showPrices ? (
                    <>
                      <td className="px-4 py-3 text-right">
                        {item.unitPrice !== undefined ? <Money value={item.unitPrice} /> : null}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {item.lineTotal !== undefined ? <Money value={item.lineTotal} /> : null}
                      </td>
                    </>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DetailSection>
      <DetailMeta
        items={[
          td('createdBy', { name: d.createdBy.name }),
          td('createdOn', { date: when(d.createdAt) }),
        ]}
      />
      {actions.dialogs}
    </DetailPage>
  );
}
