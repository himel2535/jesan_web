'use client';

import {
  Boxes,
  CalendarDays,
  CircleDollarSign,
  Hash,
  RotateCcw,
  ShoppingCart,
  StickyNote,
  Truck,
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { localizedName } from '@/core/auth/types';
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
  detailTable,
  type DetailField,
} from '@/core/ui/detail-page';
import { useUnits } from '../../master-data/api';
import { Money, useNameOf } from '../../master-data/shared/display';
import { DetailSkeleton, LoadError, Notice } from '../../master-data/shared/states';
import { usePurchaseReturn } from '../api';
import type { PurchaseReturn } from '../types';
import { usePurchaseReturnActions } from './purchase-return-actions';

const linkClass = 'text-[var(--dash-primary)] hover:underline';

export function PurchaseReturnDetail({
  slug,
  businessId,
  id,
}: {
  slug: string;
  businessId: string;
  id: string;
}) {
  const query = usePurchaseReturn(slug, businessId, id);
  if (query.isPending) return <DetailSkeleton lines={4} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  return <PurchaseReturnView slug={slug} businessId={businessId} purchaseReturn={query.data} />;
}

function PurchaseReturnView({
  slug,
  businessId,
  purchaseReturn: r,
}: {
  slug: string;
  businessId: string;
  purchaseReturn: PurchaseReturn;
}) {
  const t = useTranslations('dealership.purchases.purchaseReturns');
  const tp = useTranslations('dealership.purchases');
  const tn = useTranslations('dealership.nav');
  const tc = useTranslations('dealership.common');
  const td = useTranslations('detail');
  const format = useFormat();
  const nameOf = useNameOf();
  const locale = useLocale();
  const units = useUnits(slug, businessId);
  const saved = useSearchParams().get('saved');
  const [notice, setNotice] = useState<string | null>(
    saved === 'created' ? t('form.created') : null,
  );
  const actions = usePurchaseReturnActions({
    slug,
    businessId,
    purchaseReturn: r,
    onDone: setNotice,
  });
  const base = `/b/${encodeURIComponent(slug)}`;
  const showPrices = r.items.some((i) => 'unitPrice' in i);
  const when = (iso: string) => format.date(iso, { dateStyle: 'medium', timeStyle: 'short' });
  const day = (d: string) => format.date(`${d}T00:00:00+06:00`);

  const unitName = (key: string) => {
    const unit = units.data?.items.find((u) => u.key === key);
    return unit ? localizedName(unit, locale) : key;
  };

  const rows: DetailField[] = [
    { icon: <CalendarDays />, label: t('returnDate'), value: day(r.returnDate) },
    {
      icon: <ShoppingCart />,
      label: t('purchase'),
      value: (
        <Link
          href={`${base}/purchases/${r.purchase.id}`}
          prefetch={false}
          className={`font-mono ${linkClass}`}
        >
          {r.purchase.code}
        </Link>
      ),
    },
    {
      icon: <Truck />,
      label: t('supplier'),
      value: (
        <Link href={`${base}/suppliers/${r.supplier.id}`} prefetch={false} className={linkClass}>
          {nameOf(r.supplier)}
        </Link>
      ),
    },
    { icon: <StickyNote />, label: t('note'), value: r.note ?? '—' },
  ];

  return (
    <DetailPage>
      <Breadcrumbs
        homeHref={base}
        items={[
          { label: tn('purchaseReturns'), href: `${base}/purchase-returns` },
          { label: r.code },
        ]}
      />
      <DetailHero
        icon={<RotateCcw />}
        title={t('detail.title', { code: r.code })}
        subtitle={nameOf(r.supplier)}
        status={
          <StatusPill tone={r.status === 'void' ? 'danger' : 'success'}>
            {tp(`status.${r.status}`)}
          </StatusPill>
        }
        moreItems={actions.otherItems}
      />
      <Notice>{notice}</Notice>
      {r.status === 'void' ? (
        <VoidNote
          title={tp('detail.voidedTitle')}
          byline={
            r.voidedBy && r.voidedAt
              ? tp('detail.voidedBy', { name: r.voidedBy.name, date: when(r.voidedAt) })
              : null
          }
          reasonLabel={tp('detail.voidReason')}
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
        <DetailSection icon={<RotateCcw />} title={tc('sections.info')} rows={rows} />
      </DetailSections>
      <DetailSection icon={<Boxes />} title={t('detail.items')}>
        <div className={detailTable.wrap}>
          <table className={detailTable.table}>
            <thead className={detailTable.head}>
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  {tp('form.product')}
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  {tp('form.quantity')}
                </th>
                {showPrices ? (
                  <>
                    <th scope="col" className="px-4 py-3 text-right font-medium">
                      {tp('form.unitPrice')}
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-medium">
                      {tp('form.lineTotal')}
                    </th>
                  </>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {r.items.map((item) => (
                <tr key={item.id} className={detailTable.row}>
                  <th scope="row" className="px-4 py-3 font-medium">
                    {nameOf(item.product)}{' '}
                    <span className="text-xs text-[var(--dash-fg-muted)]">
                      ({unitName(item.product.unitKey)})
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
