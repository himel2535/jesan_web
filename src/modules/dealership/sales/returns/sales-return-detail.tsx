'use client';

import {
  Boxes,
  CalendarDays,
  CircleDollarSign,
  Hash,
  RotateCcw,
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
  VoidNote,
  detailTable,
  type DetailField,
} from '@/core/ui/detail-page';
import { Money, useNameOf } from '../../master-data/shared/display';
import { LoadError, Notice } from '../../master-data/shared/states';
import { useSalesReturn } from '../api';
import { DetailSkeleton } from '../skeletons';
import { DocumentPill, ProductName, useBusinessDay, useUnitInfo } from '../shared';
import type { SalesReturn } from '../types';
import { useSalesReturnActions } from './sales-return-actions';

const linkClass = 'text-[var(--dash-primary)] hover:underline';

export function SalesReturnDetail({
  slug,
  businessId,
  id,
}: {
  slug: string;
  businessId: string;
  id: string;
}) {
  const query = useSalesReturn(slug, businessId, id);
  if (query.isPending) return <DetailSkeleton lines={4} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  return <SalesReturnView slug={slug} businessId={businessId} salesReturn={query.data} />;
}

function SalesReturnView({
  slug,
  businessId,
  salesReturn: r,
}: {
  slug: string;
  businessId: string;
  salesReturn: SalesReturn;
}) {
  const t = useTranslations('dealership.sales.salesReturns');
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
  const actions = useSalesReturnActions({ slug, businessId, salesReturn: r, onDone: setNotice });
  const base = `/b/${encodeURIComponent(slug)}`;
  const showPrices = r.items.some((i) => 'unitPrice' in i);
  const when = (iso: string) => format.date(iso, { dateStyle: 'medium', timeStyle: 'short' });

  const rows: DetailField[] = [
    { icon: <CalendarDays />, label: t('returnDate'), value: day(r.returnDate) },
    {
      icon: <Truck />,
      label: t('delivery'),
      value: (
        <Link
          href={`${base}/deliveries/${r.delivery.id}`}
          prefetch={false}
          className={`font-mono ${linkClass}`}
        >
          {r.delivery.code}
        </Link>
      ),
    },
    {
      icon: <User />,
      label: t('customer'),
      value: (
        <Link href={`${base}/customers/${r.customer.id}`} prefetch={false} className={linkClass}>
          {nameOf(r.customer)}
        </Link>
      ),
    },
    { icon: <StickyNote />, label: t('note'), value: r.note ?? '—' },
  ];

  return (
    <DetailPage>
      <Breadcrumbs
        homeHref={base}
        items={[{ label: tn('salesReturns'), href: `${base}/sales-returns` }, { label: r.code }]}
      />
      <DetailHero
        icon={<RotateCcw />}
        title={t('detail.title', { code: r.code })}
        subtitle={nameOf(r.customer)}
        status={<DocumentPill status={r.status} />}
        moreItems={actions.otherItems}
      />
      <Notice>{notice}</Notice>
      {r.status === 'void' ? (
        <VoidNote
          title={tc('voidedTitle')}
          byline={
            r.voidedBy && r.voidedAt
              ? tc('voidedBy', { name: r.voidedBy.name, date: when(r.voidedAt) })
              : null
          }
          reasonLabel={tc('voidReason')}
          reason={r.voidReason}
        />
      ) : null}
      <DetailStats>
        <DetailStat
          emphasis={r.totalAmount === undefined}
          icon={<Boxes />}
          label={t('totalQuantity')}
          value={format.quantity(r.totalQuantity)}
        />
        {r.totalAmount !== undefined ? (
          <DetailStat
            emphasis
            icon={<CircleDollarSign />}
            hue="green"
            label={t('totalAmount')}
            value={<Money value={r.totalAmount} className="font-semibold" />}
          />
        ) : null}
        <DetailStat
          icon={<Hash />}
          hue="purple"
          label={t('detail.items')}
          value={format.number(r.items.length)}
        />
      </DetailStats>
      <DetailSections>
        <DetailSection icon={<RotateCcw />} title={tdc('sections.info')} rows={rows} />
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
              {r.items.map((item) => (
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
          td('createdBy', { name: r.createdBy.name }),
          td('createdOn', { date: when(r.createdAt) }),
        ]}
      />
      {actions.dialogs}
    </DetailPage>
  );
}
