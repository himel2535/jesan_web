'use client';

import {
  Boxes,
  CalendarClock,
  CalendarDays,
  CircleDollarSign,
  ClipboardList,
  Clock,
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
import { useCan } from '@/core/auth/can';
import { useFormat } from '@/core/i18n/use-format';
import { sumMoney } from '@/core/lib/money';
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
  VoidNote,
  detailTable,
  presentItems,
  type DetailField,
  type PillTone,
} from '@/core/ui/detail-page';
import { Money, useNameOf } from '../../master-data/shared/display';
import { LoadError, Notice } from '../../master-data/shared/states';
import { useCollections, useOrder } from '../api';
import { DetailSkeleton } from '../skeletons';
import {
  DocumentPill,
  ProductName,
  RelatedRow,
  useBusinessDay,
  useMethodLabel,
  useUnitInfo,
} from '../shared';
import { useSalePlaceRows } from '../sr';
import { useOrderActions } from './order-actions';
import type { Collection, Order, OrderDeliveryStatus } from '../types';

const PROGRESS_TONE: Record<OrderDeliveryStatus, PillTone> = {
  pending: 'neutral',
  partial: 'warning',
  delivered: 'success',
};

/**
 * One order: its lines, how much of it has been delivered, the collections against it, and the
 * actions the user may take. Prices and totals appear only when the API sends them.
 */
export function OrderDetail({
  slug,
  businessId,
  id,
}: {
  slug: string;
  businessId: string;
  id: string;
}) {
  const canSeeCollections = useCan('collection.view');
  const query = useOrder(slug, businessId, id);
  // Started together with the order (not after it), so the page does not wait twice.
  const collections = useCollections(slug, businessId, { orderId: id, page: 1 }, canSeeCollections);
  if (query.isPending) return <DetailSkeleton lines={5} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  return (
    <OrderView
      slug={slug}
      businessId={businessId}
      order={query.data}
      collections={collections.data?.items}
    />
  );
}

function OrderView({
  slug,
  businessId,
  order: o,
  collections,
}: {
  slug: string;
  businessId: string;
  order: Order;
  /** The first page of collections referencing this order (absent without collection.view). */
  collections: Collection[] | undefined;
}) {
  const t = useTranslations('dealership.sales.orders');
  const tc = useTranslations('dealership.sales.common');
  const ts = useTranslations('dealership.sales');
  const tn = useTranslations('dealership.nav');
  const tdc = useTranslations('dealership.common');
  const td = useTranslations('detail');
  const format = useFormat();
  const nameOf = useNameOf();
  const day = useBusinessDay();
  const units = useUnitInfo(slug, businessId);
  const methodLabel = useMethodLabel();
  const params = useSearchParams();
  const saved = params.get('saved');
  const failedAdvance = params.get('reason');
  const canSeeDeliveries = useCan('delivery.view');
  const canDeliver = useCan('delivery.create');
  const canCollect = useCan('collection.create');
  const canSeeCollections = useCan('collection.view');
  const [notice, setNotice] = useState<string | null>(
    saved === 'created' ? t('form.created') : null,
  );
  const actions = useOrderActions({ slug, businessId, order: o, onDone: setNotice });
  const base = `/b/${encodeURIComponent(slug)}`;
  const showPrices = o.items.some((i) => 'unitPrice' in i);
  const when = (iso: string) => format.date(iso, { dateStyle: 'medium', timeStyle: 'short' });

  // Due for this order only, approximated client-side for display: the API carries no per-order
  // due field, and a collection only references an order — it is never allocated to it (CLAUDE.md,
  // docs/API.md §11) — so this is (delivered amount) − (collections that reference this order),
  // not a true allocation. Hidden entirely when any piece it needs is missing (no `collection.view`,
  // or the viewer's prices are hidden), never shown as zero or an incomplete number.
  const activeDeliveries = o.deliveries.filter((d) => d.status === 'active');
  const hasDeliveredAmounts = activeDeliveries.every((d) => d.totalAmount !== undefined);
  const due =
    canSeeCollections && hasDeliveredAmounts && collections
      ? sumMoney([
          ...activeDeliveries.map((d) => d.totalAmount as string),
          ...collections
            .filter((c) => c.status === 'active')
            .map((c) => (c.amount.startsWith('-') ? c.amount.slice(1) : `-${c.amount}`)),
        ])
      : null;

  const salePlaceRows = useSalePlaceRows();
  const rows: DetailField[] = [
    { icon: <CalendarDays />, label: t('orderDate'), value: day(o.orderDate) },
    {
      icon: <User />,
      label: tc('customer'),
      value: (
        <Link
          href={`${base}/customers/${o.customer.id}`}
          prefetch={false}
          className="text-[var(--dash-primary)] hover:underline"
        >
          {nameOf(o.customer)}
        </Link>
      ),
    },
    { icon: <Clock />, label: ts('window.label'), value: ts(`window.${o.deliveryWindow}`) },
    { icon: <CalendarClock />, label: t('deliverBy'), value: o.deliverBy ? day(o.deliverBy) : '—' },
    { icon: <StickyNote />, label: tc('note'), value: o.note ?? '—' },
    ...salePlaceRows(o),
  ];

  const deliverable = o.status === 'active' && o.remainingQuantity !== '0';
  const deliverItem =
    canDeliver && deliverable
      ? {
          key: 'deliver',
          label: t('detail.deliver'),
          icon: <Truck aria-hidden className="size-4" />,
          href: `${base}/deliveries/new?orderId=${encodeURIComponent(o.id)}`,
        }
      : null;
  const primary = deliverItem ?? actions.correctItem;
  const more = presentItems([
    primary === actions.correctItem ? null : actions.correctItem,
    ...actions.otherItems,
  ]);

  return (
    <DetailPage>
      <Breadcrumbs
        homeHref={base}
        items={[{ label: tn('sales'), href: `${base}/sales` }, { label: o.code }]}
      />
      <DetailHero
        icon={<ClipboardList />}
        title={t('detail.title', { code: o.code })}
        subtitle={nameOf(o.customer)}
        status={
          <>
            <DocumentPill status={o.status} />
            <StatusPill tone={PROGRESS_TONE[o.deliveryStatus]}>
              {ts(`deliveryStatus.${o.deliveryStatus}`)}
            </StatusPill>
          </>
        }
        extra={
          canCollect && o.status === 'active' ? (
            <Link
              href={`${base}/collections/new?customerId=${encodeURIComponent(
                o.customer.id,
              )}&orderId=${encodeURIComponent(o.id)}`}
              prefetch={false}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[var(--dash-border)] bg-[var(--dash-surface)] px-4 text-sm font-medium hover:opacity-80"
            >
              <HandCoins aria-hidden className="size-4" />
              {t('form.takeCollection')}
            </Link>
          ) : null
        }
        primaryAction={primary ? <ItemButton item={primary} /> : null}
        moreItems={more}
      />
      <Notice>{notice}</Notice>
      {saved === 'created-no-advance' && failedAdvance ? (
        <div
          role="alert"
          className="space-y-2 rounded-card border border-[var(--dash-warning)] bg-[var(--dash-orange-card-bg)] px-2 py-1.5 text-sm text-[var(--dash-fg)]"
        >
          <p>{t('form.createdNoAdvance', { reason: failedAdvance })}</p>
          <Link
            href={`${base}/collections/new?customerId=${encodeURIComponent(
              o.customer.id,
            )}&orderId=${encodeURIComponent(o.id)}`}
            prefetch={false}
            className="font-medium underline"
          >
            {t('form.takeCollection')}
          </Link>
        </div>
      ) : null}
      {o.status === 'void' ? (
        <VoidNote
          title={tc('voidedTitle')}
          byline={
            o.voidedBy && o.voidedAt
              ? tc('voidedBy', { name: o.voidedBy.name, date: when(o.voidedAt) })
              : null
          }
          reasonLabel={tc('voidReason')}
          reason={o.voidReason}
        />
      ) : null}
      <DetailStats>
        <DetailStat
          icon={<Boxes />}
          label={tc('totalQuantity')}
          value={format.quantity(o.totalQuantity)}
        />
        <DetailStat
          icon={<PackageCheck />}
          hue="orange"
          label={t('remainingQuantity')}
          value={format.quantity(o.remainingQuantity)}
        />
        {o.totalAmount !== undefined ? (
          <DetailStat
            icon={<CircleDollarSign />}
            hue="green"
            label={tc('totalAmount')}
            value={<Money value={o.totalAmount} />}
          />
        ) : null}
        {due !== null ? (
          <DetailStat
            emphasis
            icon={<Wallet />}
            label={t('detail.due')}
            value={<Money value={due} className="font-semibold" />}
          />
        ) : null}
      </DetailStats>
      <DetailSections>
        <DetailSection icon={<ClipboardList />} title={tdc('sections.info')} rows={rows} />
        <DetailSection icon={<Truck />} title={t('detail.deliveries')}>
          {o.deliveries.length === 0 ? (
            <p className="py-2 text-sm text-[var(--dash-fg-muted)]">{t('detail.noDeliveries')}</p>
          ) : (
            <ul className="divide-y divide-[var(--dash-border)]">
              {o.deliveries.map((d) => (
                <RelatedRow key={d.id}>
                  <span className="font-mono font-medium">
                    {canSeeDeliveries ? (
                      <Link
                        href={`${base}/deliveries/${d.id}`}
                        prefetch={false}
                        className="text-[var(--dash-primary)] hover:underline"
                      >
                        {d.code}
                      </Link>
                    ) : (
                      d.code
                    )}
                  </span>
                  <span className="text-[var(--dash-fg-muted)]">{day(d.deliveryDate)}</span>
                  <span className="tabular-nums">{format.quantity(d.totalQuantity)}</span>
                  {d.totalAmount !== undefined ? <Money value={d.totalAmount} /> : null}
                  <DocumentPill status={d.status} />
                </RelatedRow>
              ))}
            </ul>
          )}
        </DetailSection>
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
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  {t('deliveredQuantity')}
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  {t('remainingQuantity')}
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
              {o.items.map((item) => (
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
                  <td className="px-4 py-3 text-right tabular-nums">
                    {format.quantity(item.deliveredQuantity)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {format.quantity(item.remainingQuantity)}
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
      {canSeeCollections ? (
        <DetailSection icon={<Wallet />} title={t('detail.collections')}>
          {collections && collections.length > 0 ? (
            <ul className="divide-y divide-[var(--dash-border)]">
              {collections.map((c) => (
                <RelatedRow key={c.id}>
                  <span className="font-mono font-medium">
                    <Link
                      href={`${base}/collections/${c.id}`}
                      prefetch={false}
                      className="text-[var(--dash-primary)] hover:underline"
                    >
                      {c.code}
                    </Link>
                  </span>
                  <span className="text-[var(--dash-fg-muted)]">{day(c.collectionDate)}</span>
                  <span>{methodLabel(c.method, c.account)}</span>
                  <Money value={c.amount} />
                  <DocumentPill status={c.status} />
                </RelatedRow>
              ))}
            </ul>
          ) : (
            <p className="py-2 text-sm text-[var(--dash-fg-muted)]">{t('detail.noCollections')}</p>
          )}
        </DetailSection>
      ) : null}
      <DetailMeta
        items={[
          td('createdBy', { name: o.createdBy.name }),
          td('createdOn', { date: when(o.createdAt) }),
        ]}
      />
      {actions.dialogs}
    </DetailPage>
  );
}
