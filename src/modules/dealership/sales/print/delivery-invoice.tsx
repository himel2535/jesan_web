'use client';

import { useTranslations } from 'next-intl';
import { useFormat } from '@/core/i18n/use-format';
import {
  DocColumns,
  DocFacts,
  DocParty,
  DocSection,
  DocTotalBar,
  PrintDocument,
} from '@/core/ui/print-document';
import { useCan } from '@/core/auth/can';
import { useNameOf } from '../../master-data/shared/display';
import { LoadError } from '../../master-data/shared/states';
import { useCollections, useDelivery } from '../api';
import { DetailSkeleton } from '../skeletons';
import { ProductName, useBusinessDay, useMethodLabel, useUnitInfo } from '../shared';
import { DueLine, useCustomerLines, useIssuerLines, usePrintCustomer } from './shared';

const cell = 'px-3 py-2';

/**
 * The printable invoice for one delivery: who it is for, what was delivered, what it came to,
 * and the payments received against its order. Prices, the payment list and the due each appear
 * only when this user may see them — the API decides, not the page.
 */
export function DeliveryInvoice({
  slug,
  businessId,
  id,
}: {
  slug: string;
  businessId: string;
  id: string;
}) {
  const t = useTranslations('dealership.sales.print');
  const tc = useTranslations('dealership.sales.common');
  const td = useTranslations('dealership.sales.deliveries');
  const format = useFormat();
  const nameOf = useNameOf();
  const day = useBusinessDay();
  const methodLabel = useMethodLabel();
  const units = useUnitInfo(slug, businessId);
  const issuer = useIssuerLines();
  const customerLines = useCustomerLines();

  const query = useDelivery(slug, businessId, id);
  const delivery = query.data;
  const customer = usePrintCustomer(slug, businessId, delivery?.customer);
  // Collections name an order only as a reference; they are never allocated to it (docs/API.md §11).
  const paymentsEnabled = useCan('collection.view') && Boolean(delivery);
  const payments = useCollections(
    slug,
    businessId,
    { orderId: delivery?.order.id, status: 'active', page: 1 },
    paymentsEnabled,
  );

  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  // Nothing is drawn until every part is in: a half-loaded sheet must never reach the printer.
  if (
    query.isPending ||
    units.isPending ||
    customer.isPending ||
    (paymentsEnabled && payments.isPending)
  ) {
    return <DetailSkeleton />;
  }

  const d = query.data;
  const showPrices = d.items.some((i) => i.unitPrice !== undefined);
  const rows = payments.data?.items ?? [];
  const more = (payments.data?.total ?? 0) - rows.length;
  const due = customer.record?.currentBalance;

  return (
    <PrintDocument
      documentTitle={t('invoiceTitle')}
      number={d.code}
      backHref={`/b/${encodeURIComponent(slug)}/deliveries/${encodeURIComponent(d.id)}`}
      backLabel={t('backToDelivery')}
      voided={d.status === 'void'}
    >
      <DocColumns
        left={<DocParty label={t('billTo')} lines={customerLines(d.customer, customer.record)} />}
        right={<DocParty label={t('from')} lines={issuer} />}
      />

      <DocFacts
        items={[
          { label: t('date'), value: day(d.deliveryDate) },
          { label: t('orderNo'), value: <span className="font-mono">{d.order.code}</span> },
          ...(d.transportReference ? [{ label: t('transport'), value: d.transportReference }] : []),
          { label: t('preparedBy'), value: d.createdBy.name },
        ]}
      />

      {d.status === 'void' ? (
        <p className="border border-doc-border px-3 py-2 text-sm font-semibold">
          {t('voidedDelivery')}
          {d.voidReason ? ` ${tc('voidReason')}: ${d.voidReason}` : ''}
        </p>
      ) : null}

      <table className="w-full border-collapse text-left text-sm">
        <caption className="sr-only">{t('items')}</caption>
        <thead className="bg-doc-accent text-doc-accent-fg">
          <tr>
            <th scope="col" className={`${cell} w-10 font-medium`}>
              {t('lineNo')}
            </th>
            <th scope="col" className={`${cell} font-medium`}>
              {t('description')}
            </th>
            <th scope="col" className={`${cell} text-right font-medium`}>
              {tc('quantity')}
            </th>
            {showPrices ? (
              <>
                <th scope="col" className={`${cell} text-right font-medium`}>
                  {tc('unitPrice')}
                </th>
                <th scope="col" className={`${cell} text-right font-medium`}>
                  {tc('lineTotal')}
                </th>
              </>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {d.items.map((item, index) => (
            <tr key={item.id} className="border-b border-doc-border even:bg-doc-row-alt">
              <td className={`${cell} tabular-nums`}>{format.number(index + 1)}</td>
              <th scope="row" className={`${cell} font-medium`}>
                <ProductName product={item.product} name={nameOf(item.product)} />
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

      <div className="space-y-1">
        <p className="text-right text-sm text-doc-muted">
          {t('totalQuantityLine', { quantity: format.quantity(d.totalQuantity) })}
        </p>
        {d.totalAmount === undefined ? null : (
          <DocTotalBar label={t('subTotal')} value={format.money(d.totalAmount)} />
        )}
      </div>

      {d.note ? (
        <p className="text-sm">
          <span className="font-bold">{t('note')}: </span>
          {d.note}
        </p>
      ) : null}

      {d.creditLimitExceeded ? <p className="text-sm font-medium">{td('creditWarning')}</p> : null}

      {paymentsEnabled ? (
        <DocSection title={t('paymentInformation')}>
          {payments.isError ? (
            <p className="text-sm text-doc-muted">{t('paymentsFailed')}</p>
          ) : rows.length === 0 ? (
            <p className="text-sm text-doc-muted">{t('noPayments')}</p>
          ) : (
            <>
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-doc-border text-doc-muted">
                  <tr>
                    <th scope="col" className={`${cell} font-medium`}>
                      {t('date')}
                    </th>
                    <th scope="col" className={`${cell} font-medium`}>
                      {t('method')}
                    </th>
                    <th scope="col" className={`${cell} font-medium`}>
                      {t('reference')}
                    </th>
                    <th scope="col" className={`${cell} text-right font-medium`}>
                      {tc('amount')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((c) => (
                    <tr key={c.id} className="border-b border-doc-border last:border-0">
                      <td className={cell}>{day(c.collectionDate)}</td>
                      <td className={cell}>{methodLabel(c.method, c.account)}</td>
                      <td className={`${cell} font-mono text-xs`}>{c.reference ?? '—'}</td>
                      <td className={`${cell} text-right tabular-nums`}>
                        {format.money(c.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {more > 0 ? (
                <p className="text-sm text-doc-muted">{t('morePayments', { count: more })}</p>
              ) : null}
            </>
          )}
        </DocSection>
      ) : null}

      {due === undefined ? null : (
        <div className="space-y-1">
          <DueLine balance={due} />
          <p className="text-xs text-doc-muted">{t('dueNote')}</p>
        </div>
      )}
    </PrintDocument>
  );
}
