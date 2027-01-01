'use client';

import { Ban, CalendarDays, CreditCard, IdCard, StickyNote, Wallet } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
import { useErrorMessage } from '@/core/api/field-errors';
import { useRequestChange } from '@/core/approvals/request-dialog';
import { useCan } from '@/core/auth/can';
import { ConfirmDialog } from '@/core/ui/confirm-dialog';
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
  presentItems,
  type DetailField,
} from '@/core/ui/detail-page';
import { useBusinessDay, useMethodLabel } from '../expenses/shared';
import { DetailSkeleton } from '../expenses/skeletons';
import { ReasonInput, reasonError } from '../master-data/shared/fields';
import { Money, useNameOf, useRecordDates } from '../master-data/shared/display';
import { LoadError, Notice } from '../master-data/shared/states';
import { useSalaryPayment, useVoidSalaryPayment } from './api';
import { useMonthLabel } from './month';
import { useSalaryPaymentRequestTarget } from './correction';
import type { SalaryPayment } from './types';

/** One salary payment, with what may be done to it. */
export function SalaryDetail({
  slug,
  businessId,
  id,
}: {
  slug: string;
  businessId: string;
  id: string;
}) {
  const query = useSalaryPayment(slug, businessId, id);
  if (query.isPending) return <DetailSkeleton lines={4} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  return <SalaryView slug={slug} businessId={businessId} payment={query.data} />;
}

function SalaryView({
  slug,
  businessId,
  payment: p,
}: {
  slug: string;
  businessId: string;
  payment: SalaryPayment;
}) {
  const t = useTranslations('dealership.payroll.salary');
  const tc = useTranslations('dealership.common');
  const tn = useTranslations('dealership.nav');
  const day = useBusinessDay();
  const nameOf = useNameOf();
  const monthLabel = useMonthLabel();
  const methodLabel = useMethodLabel();
  const recordDates = useRecordDates();
  const saved = useSearchParams().get('saved');
  const canVoid = useCan('salary.payment.void');
  const requestTarget = useSalaryPaymentRequestTarget(p);
  const [notice, setNotice] = useState<string | null>(saved === 'created' ? t('form.saved') : null);
  const [voiding, setVoiding] = useState(false);
  const request = useRequestChange(slug, requestTarget, setNotice);
  const home = `/b/${encodeURIComponent(slug)}`;
  const base = `${home}/salary-payments`;

  const info: DetailField[] = [
    { icon: <IdCard />, label: t('employee'), value: p.employee.name },
    { icon: <IdCard />, label: tc('code'), value: p.employee.code },
    {
      icon: <CalendarDays />,
      label: t('periodMonth'),
      value: monthLabel(p.periodMonth),
    },
    { icon: <CalendarDays />, label: t('paymentDate'), value: day(p.paymentDate) },
    {
      icon: <CreditCard />,
      label: t('method'),
      value: methodLabel(p.method, p.account),
    },
    { icon: <Wallet />, label: t('agreedSalary'), value: <Money value={p.agreedSalary} /> },
    ...(p.note ? [{ icon: <StickyNote />, label: t('note'), value: p.note }] : []),
  ];

  const more = presentItems([
    request.item,
    p.status === 'active' &&
      canVoid && {
        key: 'void',
        label: t('detail.void'),
        icon: <Ban aria-hidden className="size-4" />,
        tone: 'danger' as const,
        onSelect: () => (setNotice(null), setVoiding(true)),
      },
  ]);

  return (
    <DetailPage>
      <Breadcrumbs
        homeHref={home}
        items={[{ label: tn('salary'), href: base }, { label: p.code }]}
      />
      <DetailHero
        icon={<Wallet />}
        title={p.employee.name}
        subtitle={
          <>
            {tc('code')}: <span className="font-mono">{p.code}</span> ·{' '}
            {nameOf(p.employee.designation)}
          </>
        }
        status={
          <StatusPill tone={p.status === 'void' ? 'danger' : 'success'}>
            {p.status === 'void' ? t('status.void') : t('status.active')}
          </StatusPill>
        }
        moreItems={more}
      />
      <Notice>{notice}</Notice>
      {p.status === 'void' ? (
        <VoidNote
          title={t('detail.voidedTitle')}
          byline={p.voidedAt ? `${t('detail.voidedOn')}: ${day(p.voidedAt.slice(0, 10))}` : null}
          reasonLabel={t('detail.voidReason')}
          reason={p.voidReason}
        />
      ) : null}
      <DetailStats>
        <DetailStat
          emphasis
          icon={<Wallet />}
          label={t('amount')}
          value={<Money value={p.amount} className="font-semibold" />}
        />
      </DetailStats>
      <DetailSections>
        <DetailSection
          icon={<Wallet />}
          title={t('detail.forMonth', { month: monthLabel(p.periodMonth) })}
          rows={info}
        />
      </DetailSections>
      {/* The same money is already in the cash book: this is an expense too. */}
      <p className="text-sm text-fg-muted">{t('detail.expenseNote')}</p>
      <DetailMeta items={recordDates(p)} />
      {request.dialog}
      {voiding ? (
        <VoidSalaryDialog
          slug={slug}
          businessId={businessId}
          payment={p}
          onClose={() => setVoiding(false)}
          onDone={(message) => (setVoiding(false), setNotice(message))}
        />
      ) : null}
    </DetailPage>
  );
}

function VoidSalaryDialog({
  slug,
  businessId,
  payment,
  onClose,
  onDone,
}: {
  slug: string;
  businessId: string;
  payment: SalaryPayment;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const t = useTranslations('dealership.payroll.salary.detail');
  const tc = useTranslations('dealership.common');
  const id = useId();
  const errorMessage = useErrorMessage();
  const voidPayment = useVoidSalaryPayment(slug, businessId);
  const [reason, setReason] = useState('');
  const [showReasonError, setShowReasonError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const confirm = async () => {
    if (inFlight.current) return;
    if (reasonError(reason)) return setShowReasonError(true);
    inFlight.current = true;
    setError(null);
    try {
      await voidPayment.mutateAsync({ id: payment.id, reason: reason.trim() });
      onDone(t('voided'));
    } catch (cause) {
      setError(errorMessage.message(cause));
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <ConfirmDialog
      open
      title={t('void')}
      confirmLabel={t('void')}
      cancelLabel={tc('cancel')}
      danger
      pending={voidPayment.isPending}
      pendingLabel={tc('saving')}
      error={error}
      onCancel={() => (voidPayment.isPending ? undefined : onClose())}
      onConfirm={() => void confirm()}
    >
      <div className="space-y-2">
        <p>{t('voidBody')}</p>
        <ReasonInput
          id={`${id}-reason`}
          value={reason}
          onChange={setReason}
          error={showReasonError && reasonError(reason) ? tc('reasonRequired') : undefined}
        />
      </div>
    </ConfirmDialog>
  );
}
