'use client';

import { useTranslations } from 'next-intl';
import { useFormat } from '@/core/i18n/use-format';
import { useNameOf } from '../master-data/shared/display';
import { DetailSkeleton, LoadError } from '../master-data/shared/states';
import { useUnitInfo } from '../sales/shared';
import { usePurchase, useSupplierPayment } from '../purchases/api';
import { useSupplierMethodLabel } from '../purchases/shared';
import { VoucherSheet } from './voucher-sheet';

interface Props {
  slug: string;
  businessId: string;
  id: string;
}

const cell = 'px-3 py-2';
const home = (slug: string) => `/b/${encodeURIComponent(slug)}`;

export function PurchaseVoucher({ slug, businessId, id }: Props) {
  const t = useTranslations('dealership.vouchers');
  const format = useFormat();
  const nameOf = useNameOf();
  const methodLabel = useSupplierMethodLabel();
  const units = useUnitInfo(slug, businessId);
  const query = usePurchase(slug, businessId, id);
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  if (query.isPending || units.isPending) return <DetailSkeleton />;
  const p = query.data;
  const showPrices = p.items.some((item) => item.unitPrice !== undefined);
  return (
    <VoucherSheet
      title={t('titles.purchase')}
      number={p.code}
      backHref={`${home(slug)}/purchases/${p.id}`}
      date={p.purchaseDate}
      party={{ label: t('supplier'), lines: [nameOf(p.supplier), p.supplier.code] }}
      facts={[
        ...(p.supplierReference
          ? [{ label: t('supplierReference'), value: p.supplierReference }]
          : []),
        ...(p.paidAmount === undefined
          ? []
          : [
              { label: t('paid'), value: format.money(p.paidAmount) },
              { label: t('method'), value: methodLabel(p.paymentMethod, p.paymentAccount) },
            ]),
      ]}
      amount={p.totalAmount}
      amountLabel={t('total')}
      note={p.note}
      preparedBy={p.createdBy.name}
      voided={p.status === 'void'}
      voidReason={p.voidReason}
      signature={t('supplierSignature')}
    >
      <table className="w-full border-collapse text-left text-sm">
        <thead className="bg-doc-accent text-doc-accent-fg">
          <tr>
            <th scope="col" className={`${cell} font-medium`}>
              {t('item')}
            </th>
            <th scope="col" className={`${cell} text-right font-medium`}>
              {t('quantity')}
            </th>
            {showPrices ? (
              <>
                <th scope="col" className={`${cell} text-right font-medium`}>
                  {t('unitPrice')}
                </th>
                <th scope="col" className={`${cell} text-right font-medium`}>
                  {t('lineTotal')}
                </th>
              </>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {p.items.map((item) => (
            <tr key={item.id} className="border-b border-doc-border even:bg-doc-row-alt">
              <th scope="row" className={`${cell} font-medium`}>
                <span className="font-mono text-xs">{item.product.code}</span>{' '}
                {nameOf(item.product)}
              </th>
              <td className={`${cell} text-right tabular-nums`}>
                {format.quantity(item.quantity)} {units.nameOf(item.product.unitKey)}
              </td>
              {showPrices ? (
                <>
                  <td className={`${cell} text-right tabular-nums`}>
                    {item.unitPrice === undefined ? null : format.money(item.unitPrice)}
                  </td>
                  <td className={`${cell} text-right tabular-nums`}>
                    {item.lineTotal === undefined ? null : format.money(item.lineTotal)}
                  </td>
                </>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </VoucherSheet>
  );
}

export function SupplierPaymentVoucher({ slug, businessId, id }: Props) {
  const t = useTranslations('dealership.vouchers');
  const nameOf = useNameOf();
  const methodLabel = useSupplierMethodLabel();
  const query = useSupplierPayment(slug, businessId, id);
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  if (query.isPending) return <DetailSkeleton />;
  const p = query.data;
  return (
    <VoucherSheet
      title={t('titles.supplierPayment')}
      number={p.code}
      backHref={`${home(slug)}/supplier-payments/${p.id}`}
      date={p.paymentDate}
      party={{ label: t('paidTo'), lines: [nameOf(p.supplier), p.supplier.code] }}
      facts={[
        { label: t('method'), value: methodLabel(p.method) },
        ...(p.reference ? [{ label: t('reference'), value: p.reference }] : []),
        ...(p.purchase ? [{ label: t('againstPurchase'), value: p.purchase.code }] : []),
      ]}
      amount={p.amount}
      amountLabel={t('amountPaid')}
      note={p.note}
      preparedBy={p.createdBy.name}
      voided={p.status === 'void'}
      voidReason={p.voidReason}
    />
  );
}
