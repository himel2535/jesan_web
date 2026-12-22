'use client';

import { useTranslations } from 'next-intl';
import { useDynamicT } from '@/core/i18n/use-dynamic-t';
import { useFormat } from '@/core/i18n/use-format';
import {
  DocColumns,
  DocFacts,
  DocParty,
  DocSection,
  DocSignatures,
  DocTotalBar,
  PrintDocument,
} from '@/core/ui/print-document';
import { LoadError } from '../../master-data/shared/states';
import { useCollection } from '../api';
import { DetailSkeleton } from '../skeletons';
import { useBusinessDay, useMethodLabel } from '../shared';
import { DueLine, useCustomerLines, useIssuerLines, usePrintCustomer } from './shared';

/**
 * The printable money receipt for one payment — an advance, a payment taken with the sale, or a
 * later collection; they are all the same record. The reference is labelled by the method
 * (TxnID for bKash, cheque number for a cheque), since the API stores only a method key and a
 * reference string: no bank or wallet account details exist yet (DECISIONS.md).
 */
export function CollectionReceipt({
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
  const format = useFormat();
  const day = useBusinessDay();
  const dt = useDynamicT();
  const methodLabel = useMethodLabel();
  const issuer = useIssuerLines();
  const customerLines = useCustomerLines();

  const query = useCollection(slug, businessId, id);
  const customer = usePrintCustomer(slug, businessId, query.data?.customer);

  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  if (query.isPending || customer.isPending) return <DetailSkeleton lines={1} />;

  const c = query.data;
  const due = customer.record?.currentBalance;
  const referenceLabel = dt(`dealership.sales.print.referenceLabels.${c.method}`, t('reference'));

  return (
    <PrintDocument
      documentTitle={t('receiptTitle')}
      number={c.code}
      backHref={`/b/${encodeURIComponent(slug)}/collections/${encodeURIComponent(c.id)}`}
      backLabel={t('backToCollection')}
      voided={c.status === 'void'}
    >
      <DocColumns
        left={
          <DocParty label={t('receivedFrom')} lines={customerLines(c.customer, customer.record)} />
        }
        right={<DocParty label={t('from')} lines={issuer} />}
      />

      <DocFacts
        items={[
          { label: t('date'), value: day(c.collectionDate) },
          {
            label: t('againstOrder'),
            value: c.order ? (
              <span className="font-mono">{c.order.code}</span>
            ) : (
              <span className="text-doc-muted">—</span>
            ),
          },
          { label: t('preparedBy'), value: c.createdBy.name },
        ]}
      />

      {c.status === 'void' ? (
        <p className="border border-doc-border px-3 py-2 text-sm font-semibold">
          {t('voidedCollection')}
          {c.voidReason ? ` ${tc('voidReason')}: ${c.voidReason}` : ''}
        </p>
      ) : null}

      <DocSection title={t('paymentInformation')}>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
          <dt className="text-doc-muted">{t('method')}:</dt>
          <dd className="font-medium">{methodLabel(c.method, c.account)}</dd>
          {c.reference ? (
            <>
              <dt className="text-doc-muted">{referenceLabel}:</dt>
              <dd className="font-mono font-medium">{c.reference}</dd>
            </>
          ) : null}
        </dl>
      </DocSection>

      <DocTotalBar label={t('amountReceived')} value={format.money(c.amount)} />

      {c.note ? (
        <p className="text-sm">
          <span className="font-bold">{t('note')}: </span>
          {c.note}
        </p>
      ) : null}

      {due === undefined ? null : (
        <div className="space-y-1">
          <DueLine balance={due} />
          <p className="text-xs text-doc-muted">{t('dueNote')}</p>
        </div>
      )}

      <DocSignatures left={t('customerSignature')} right={t('receivedBy')} />
    </PrintDocument>
  );
}
