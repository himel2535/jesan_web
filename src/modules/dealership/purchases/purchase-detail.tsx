'use client';

import {
  Boxes,
  CalendarDays,
  FileText,
  Hash,
  ShoppingCart,
  StickyNote,
  Truck,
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
  ItemButton,
  StatusPill,
  VoidNote,
  detailTable,
  type DetailField,
} from '@/core/ui/detail-page';
import { Money, useNameOf } from '../master-data/shared/display';
import { DetailSkeleton, LoadError, Notice } from '../master-data/shared/states';
import { usePurchase } from './api';
import { usePurchaseActions } from './purchase-actions';
import { useSupplierMethodLabel } from './shared';
import type { Purchase } from './types';
import { VoucherLink } from '../vouchers/voucher-link';

/** `YYYY-MM-DD` (business day) → localized date, read as a Dhaka date. */
export function useBusinessDate() {
  const format = useFormat();
  return (day: string) => format.date(`${day}T00:00:00+06:00`);
}

/**
 * One purchase with its lines. Prices and totals appear only when the API sends them
 * (`product.cost.view`); without them there is no column at all.
 */
export function PurchaseDetail({
  slug,
  businessId,
  id,
}: {
  slug: string;
  businessId: string;
  id: string;
}) {
  const query = usePurchase(slug, businessId, id);
  if (query.isPending) return <DetailSkeleton lines={5} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  return <PurchaseView slug={slug} businessId={businessId} purchase={query.data} />;
}

function PurchaseView({
  slug,
  businessId,
  purchase: p,
}: {
  slug: string;
  businessId: string;
  purchase: Purchase;
}) {
  const t = useTranslations('dealership.purchases');
  const tn = useTranslations('dealership.nav');
  const tc = useTranslations('dealership.common');
  const td = useTranslations('detail');
  const format = useFormat();
  const nameOf = useNameOf();
  const methodLabel = useSupplierMethodLabel();
  const day = useBusinessDate();
  const saved = useSearchParams().get('saved');
  const canSeeStock = useCan('stock.view');
  const [notice, setNotice] = useState<string | null>(
    saved === 'created' ? t('form.created') : null,
  );
  const actions = usePurchaseActions({ slug, businessId, purchase: p, onDone: setNotice });
  const base = `/b/${encodeURIComponent(slug)}`;
  const showPrices = p.items.some((i) => 'unitPrice' in i);
  const when = (iso: string) => format.date(iso, { dateStyle: 'medium', timeStyle: 'short' });

  const rows: DetailField[] = [
    { icon: <CalendarDays />, label: t('date'), value: day(p.purchaseDate) },
    { icon: <Truck />, label: t('supplier'), value: nameOf(p.supplier) },
    {
      icon: <Wallet />,
      label: t('form.paymentMethod'),
      value: methodLabel(p.paymentMethod, p.paymentAccount),
    },
    { icon: <FileText />, label: t('supplierReference'), value: p.supplierReference ?? '—' },
    { icon: <StickyNote />, label: t('note'), value: p.note ?? '—' },
  ];

  return (
    <DetailPage>
      <Breadcrumbs
        homeHref={base}
        items={[{ label: tn('purchases'), href: `${base}/purchases` }, { label: p.code }]}
      />
      <DetailHero
        icon={<ShoppingCart />}
        title={t('detail.title', { code: p.code })}
        subtitle={nameOf(p.supplier)}
        status={
          <StatusPill tone={p.status === 'void' ? 'danger' : 'success'}>
            {t(`status.${p.status}`)}
          </StatusPill>
        }
        extra={<VoucherLink slug={slug} path={`purchases/${p.id}`} code={p.code} />}
        primaryAction={actions.correctItem ? <ItemButton item={actions.correctItem} /> : null}
        moreItems={actions.otherItems}
      />
      <Notice>{notice}</Notice>
      {p.status === 'void' ? (
        <VoidNote
          title={t('detail.voidedTitle')}
          byline={
            p.voidedBy && p.voidedAt
              ? t('detail.voidedBy', { name: p.voidedBy.name, date: when(p.voidedAt) })
              : null
          }
          reasonLabel={t('detail.voidReason')}
          reason={p.voidReason}
        />
      ) : null}
      <DetailStats>
        <DetailStat
          icon={<Boxes />}
          label={t('totalQuantity')}
          value={format.quantity(p.totalQuantity)}
          emphasis={p.totalAmount === undefined}
        />
        {p.totalAmount !== undefined ? (
          <DetailStat
            emphasis
            icon={<Wallet />}
            hue="green"
            label={t('totalAmount')}
            value={<Money value={p.totalAmount} className="font-semibold" />}
          />
        ) : null}
        {p.paidAmount !== undefined ? (
          <DetailStat
            icon={<Wallet />}
            hue="orange"
            label={t('form.paidAmount')}
            value={<Money value={p.paidAmount} className="font-semibold" />}
          />
        ) : null}
        <DetailStat
          icon={<Hash />}
          hue="purple"
          label={t('detail.items')}
          value={format.number(p.items.length)}
        />
      </DetailStats>
      <DetailSections>
        <DetailSection icon={<ShoppingCart />} title={tc('sections.info')} rows={rows} />
      </DetailSections>
      <DetailSection icon={<Boxes />} title={t('detail.items')}>
        <div className={detailTable.wrap}>
          <table className={detailTable.table}>
            <thead className={detailTable.head}>
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  {t('form.product')}
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  {t('form.quantity')}
                </th>
                {showPrices ? (
                  <>
                    <th scope="col" className="px-4 py-3 text-right font-medium">
                      {t('form.unitPrice')}
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-medium">
                      {t('form.lineTotal')}
                    </th>
                  </>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {p.items.map((item) => (
                <tr key={item.id} className={detailTable.row}>
                  <th scope="row" className="px-4 py-3 font-medium">
                    <span className="font-mono text-xs text-[var(--dash-fg-muted)]">
                      {item.product.code}
                    </span>{' '}
                    {canSeeStock ? (
                      <Link
                        href={`${base}/stock/${item.product.id}`}
                        prefetch={false}
                        aria-label={t('detail.stockHistory', { name: nameOf(item.product) })}
                        className="hover:underline"
                      >
                        {nameOf(item.product)}
                      </Link>
                    ) : (
                      nameOf(item.product)
                    )}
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
          td('createdBy', { name: p.createdBy.name }),
          td('createdOn', { date: when(p.createdAt) }),
        ]}
      />
      {actions.dialogs}
    </DetailPage>
  );
}
