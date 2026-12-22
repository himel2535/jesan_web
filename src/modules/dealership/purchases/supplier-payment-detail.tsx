'use client';

import {
  CalendarDays,
  CreditCard,
  FileText,
  HandCoins,
  StickyNote,
  Truck,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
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
  type DetailField,
} from '@/core/ui/detail-page';
import { Money, useNameOf } from '../master-data/shared/display';
import { DetailSkeleton, LoadError, Notice } from '../master-data/shared/states';
import { VoucherLink } from '../vouchers/voucher-link';
import { useSupplierPayment } from './api';
import { useSupplierMethodLabel } from './shared';

/** One payment to a supplier. */
export function SupplierPaymentDetail({
  slug,
  businessId,
  id,
}: {
  slug: string;
  businessId: string;
  id: string;
}) {
  const t = useTranslations('dealership.vouchers');
  const tn = useTranslations('dealership.nav');
  const td = useTranslations('detail');
  const format = useFormat();
  const nameOf = useNameOf();
  const methodLabel = useSupplierMethodLabel();
  const saved = useSearchParams().get('saved');
  const query = useSupplierPayment(slug, businessId, id);
  if (query.isPending) return <DetailSkeleton lines={4} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  const p = query.data;
  const home = `/b/${encodeURIComponent(slug)}`;
  const when = (iso: string) => format.date(iso, { dateStyle: 'medium', timeStyle: 'short' });
  const link = 'hover:underline';

  const rows: DetailField[] = [
    {
      icon: <Truck />,
      label: t('supplier'),
      value: (
        <Link href={`${home}/suppliers/${p.supplier.id}`} prefetch={false} className={link}>
          {nameOf(p.supplier)}
        </Link>
      ),
    },
    {
      icon: <CalendarDays />,
      label: t('date'),
      value: format.date(`${p.paymentDate}T00:00:00+06:00`),
    },
    { icon: <CreditCard />, label: t('method'), value: methodLabel(p.method) },
    { icon: <FileText />, label: t('reference'), value: p.reference ?? '—' },
    {
      icon: <Wallet />,
      label: t('againstPurchase'),
      value: p.purchase ? (
        <Link href={`${home}/purchases/${p.purchase.id}`} prefetch={false} className={link}>
          {p.purchase.code}
        </Link>
      ) : (
        '—'
      ),
    },
    { icon: <StickyNote />, label: t('note'), value: p.note ?? '—' },
  ];

  return (
    <DetailPage>
      <Breadcrumbs
        homeHref={home}
        items={[{ label: tn('suppliers'), href: `${home}/suppliers` }, { label: p.code }]}
      />
      <DetailHero
        icon={<HandCoins />}
        title={t('supplierPaymentPage.title', { code: p.code })}
        subtitle={nameOf(p.supplier)}
        status={
          <StatusPill tone={p.status === 'void' ? 'danger' : 'success'}>
            {t(`supplierPaymentPage.status.${p.status}`)}
          </StatusPill>
        }
        extra={<VoucherLink slug={slug} path={`supplier-payments/${p.id}`} code={p.code} />}
      />
      <Notice>{saved === 'created' ? t('supplierPaymentPage.created') : null}</Notice>
      {p.status === 'void' ? (
        <VoidNote
          title={t('voided')}
          byline={null}
          reasonLabel={t('voidReason')}
          reason={p.voidReason}
        />
      ) : null}
      <DetailStats>
        <DetailStat
          emphasis
          hue="orange"
          icon={<Wallet />}
          label={t('supplierPaymentPage.amount')}
          value={<Money value={p.amount} className="font-semibold" />}
        />
      </DetailStats>
      <DetailSections>
        <DetailSection icon={<HandCoins />} title={t('supplierPaymentPage.info')} rows={rows} />
      </DetailSections>
      <DetailMeta
        items={[
          td('createdBy', { name: p.createdBy.name }),
          td('createdOn', { date: when(p.createdAt) }),
        ]}
      />
    </DetailPage>
  );
}
