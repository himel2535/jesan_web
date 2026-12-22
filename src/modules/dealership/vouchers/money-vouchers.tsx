'use client';

import { useLocale, useTranslations } from 'next-intl';
import { localizedName } from '@/core/auth/types';
import { useFormat } from '@/core/i18n/use-format';
import { sumMoney } from '@/core/lib/money';
import { useLedgerEntry } from '../accounts/api';
import { useLoan } from '../balance-sheet/api';
import { useCapitalEntry, useFundTransfer, useMethodTransfer } from '../capital/api';
import { useMethodLabel } from '../capital/shared';
import { useCommissionEntry } from '../commission/api';
import { useExpense } from '../expenses/api';
import { useNameOf } from '../master-data/shared/display';
import { DetailSkeleton, LoadError } from '../master-data/shared/states';
import { VoucherSheet } from './voucher-sheet';

interface Props {
  slug: string;
  businessId: string;
  id: string;
}

const home = (slug: string) => `/b/${encodeURIComponent(slug)}`;

export function ExpenseVoucher({ slug, businessId, id }: Props) {
  const t = useTranslations('dealership.vouchers');
  const nameOf = useNameOf();
  const methodLabel = useMethodLabel();
  const query = useExpense(slug, businessId, id);
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  if (query.isPending) return <DetailSkeleton />;
  const e = query.data;
  return (
    <VoucherSheet
      title={t('titles.expense')}
      number={e.code}
      backHref={`${home(slug)}/expenses/${e.id}`}
      date={e.expenseDate}
      facts={[
        { label: t('category'), value: nameOf(e.category) },
        { label: t('method'), value: methodLabel(e.method, e.account) },
        ...(e.proofNote ? [{ label: t('proof'), value: e.proofNote }] : []),
      ]}
      amount={e.amount}
      amountLabel={t('amountPaid')}
      note={e.note}
      preparedBy={e.createdBy.name}
      voided={e.status === 'void'}
      voidReason={e.voidReason}
    />
  );
}

export function CommissionVoucher({ slug, businessId, id }: Props) {
  const t = useTranslations('dealership.vouchers');
  const methodLabel = useMethodLabel();
  const query = useCommissionEntry(slug, businessId, id);
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  if (query.isPending) return <DetailSkeleton />;
  const e = query.data;
  return (
    <VoucherSheet
      title={t('titles.commission')}
      number={e.code}
      backHref={`${home(slug)}/commission`}
      date={e.receivedDate}
      facts={e.method ? [{ label: t('method'), value: methodLabel(e.method, e.account) }] : []}
      amount={e.amount}
      amountLabel={t('amountReceived')}
      note={e.note}
      voided={false}
      signature={t('payerSignature')}
    />
  );
}

export function CapitalVoucher({ slug, businessId, id }: Props) {
  const t = useTranslations('dealership.vouchers');
  const methodLabel = useMethodLabel();
  const query = useCapitalEntry(slug, businessId, id);
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  if (query.isPending) return <DetailSkeleton />;
  const e = query.data;
  const invested = e.kind === 'investment';
  return (
    <VoucherSheet
      title={t(invested ? 'titles.investment' : 'titles.withdrawal')}
      number={e.code}
      backHref={`${home(slug)}/capital/entries/${e.id}`}
      date={e.entryDate}
      party={{
        label: t(invested ? 'receivedFrom' : 'paidTo'),
        lines: [e.investor.name, e.investor.code],
      }}
      facts={[
        { label: t('method'), value: methodLabel(e.method, e.account) },
        ...(e.reference ? [{ label: t('reference'), value: e.reference }] : []),
      ]}
      amount={e.amount}
      amountLabel={t(invested ? 'amountReceived' : 'amountPaid')}
      note={e.note}
      preparedBy={e.createdBy.name}
      voided={e.status === 'void'}
      voidReason={e.voidReason}
      signature={t('investorSignature')}
    />
  );
}

export function FundTransferVoucher({ slug, businessId, id }: Props) {
  const t = useTranslations('dealership.vouchers');
  const tk = useTranslations('dealership.capital.transfers.kinds');
  const locale = useLocale();
  const methodLabel = useMethodLabel();
  const query = useFundTransfer(slug, businessId, id);
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  if (query.isPending) return <DetailSkeleton />;
  const e = query.data;
  const sent = e.side === 'out';
  return (
    <VoucherSheet
      title={t('titles.fundTransfer')}
      number={e.code}
      backHref={`${home(slug)}/capital/transfers/${e.id}`}
      date={e.entryDate}
      party={{
        label: t(sent ? 'paidTo' : 'receivedFrom'),
        lines: [localizedName(e.counterpart, locale)],
      }}
      facts={[
        { label: t('kind'), value: tk(e.kind) },
        { label: t('method'), value: methodLabel(e.method, e.account) },
      ]}
      amount={e.amount}
      amountLabel={t(sent ? 'amountPaid' : 'amountReceived')}
      note={e.note}
      preparedBy={e.createdBy.name}
      voided={e.status === 'void'}
      voidReason={e.voidReason}
    />
  );
}

export function MethodTransferVoucher({ slug, businessId, id }: Props) {
  const t = useTranslations('dealership.vouchers');
  const methodLabel = useMethodLabel();
  const query = useMethodTransfer(slug, businessId, id);
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  if (query.isPending) return <DetailSkeleton />;
  const e = query.data;
  return (
    <VoucherSheet
      title={t('titles.methodTransfer')}
      number={e.code}
      backHref={`${home(slug)}/capital/method-transfers/${e.id}`}
      date={e.entryDate}
      facts={[
        { label: t('fromMethod'), value: methodLabel(e.fromMethod, e.fromAccount) },
        { label: t('toMethod'), value: methodLabel(e.toMethod, e.toAccount) },
        ...(e.reference ? [{ label: t('reference'), value: e.reference }] : []),
      ]}
      amount={e.amount}
      amountLabel={t('amountMoved')}
      note={e.note}
      preparedBy={e.createdBy.name}
      voided={e.status === 'void'}
      voidReason={e.voidReason}
      signature={t('preparerSignature')}
    />
  );
}

export function LoanVoucher({ slug, businessId, id }: Props) {
  const t = useTranslations('dealership.vouchers');
  const methodLabel = useMethodLabel();
  const query = useLoan(slug, businessId, id);
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  if (query.isPending) return <DetailSkeleton />;
  const loan = query.data;
  return (
    <VoucherSheet
      title={t('titles.loan')}
      number={loan.code}
      backHref={`${home(slug)}/balance-sheet/loans/${loan.id}`}
      date={loan.entryDate}
      party={{ label: t('receivedFrom'), lines: [loan.lenderName] }}
      facts={[{ label: t('method'), value: methodLabel(loan.method, loan.account) }]}
      amount={loan.amount}
      amountLabel={t('amountReceived')}
      note={loan.note}
      voided={loan.status === 'void'}
      signature={t('lenderSignature')}
    />
  );
}

export function LoanRepaymentVoucher({
  slug,
  businessId,
  id,
  repaymentId,
}: Props & { repaymentId: string }) {
  const t = useTranslations('dealership.vouchers');
  const format = useFormat();
  const methodLabel = useMethodLabel();
  const query = useLoan(slug, businessId, id);
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  if (query.isPending) return <DetailSkeleton />;
  const loan = query.data;
  const r = loan.repayments.find((row) => row.id === repaymentId);
  if (!r) return <p role="alert">{t('notFound')}</p>;
  return (
    <VoucherSheet
      title={t('titles.loanRepayment')}
      number={r.code}
      backHref={`${home(slug)}/balance-sheet/loans/${loan.id}`}
      date={r.entryDate}
      party={{ label: t('paidTo'), lines: [loan.lenderName] }}
      facts={[
        { label: t('loanNo'), value: loan.code },
        { label: t('method'), value: methodLabel(r.method, r.account) },
        { label: t('principal'), value: format.money(r.principal) },
        { label: t('interest'), value: format.money(r.interest) },
      ]}
      // Shown only, from the API's two figures; nothing is stored from it.
      amount={sumMoney([r.principal, r.interest]) ?? undefined}
      amountLabel={t('amountPaid')}
      note={r.note}
      voided={r.status === 'void'}
      signature={t('lenderSignature')}
    />
  );
}

/** A hand-entered cash-in or cash-out row of the business ledger. */
export function LedgerVoucher({ slug, businessId, id }: Props) {
  const t = useTranslations('dealership.vouchers');
  const methodLabel = useMethodLabel();
  const query = useLedgerEntry(slug, businessId, id);
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  if (query.isPending) return <DetailSkeleton />;
  const e = query.data;
  const received = e.direction === 'in';
  return (
    <VoucherSheet
      title={t(received ? 'titles.cashIn' : 'titles.cashOut')}
      number={e.code ?? '—'}
      backHref={`${home(slug)}/accounts`}
      date={e.entryDate}
      facts={e.method ? [{ label: t('method'), value: methodLabel(e.method, e.account) }] : []}
      amount={e.amount}
      amountLabel={t(received ? 'amountReceived' : 'amountPaid')}
      note={e.note}
      preparedBy={e.createdBy.name}
      voided={e.status === 'void'}
    />
  );
}
