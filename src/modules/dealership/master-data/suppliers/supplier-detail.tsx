'use client';

import {
  CircleCheck,
  CreditCard,
  Gauge,
  History,
  Languages,
  MapPin,
  Pencil,
  Phone,
  Power,
  Tag,
  Truck,
  Wallet,
} from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { useCan } from '@/core/auth/can';
import type { Locale } from '@/core/i18n/config';
import { formatNumber } from '@/core/i18n/format';
import { useFormat } from '@/core/i18n/use-format';
import { absoluteMoney } from '@/core/lib/money';
import { cn } from '@/core/ui/cn';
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
  presentItems,
  type DetailField,
} from '@/core/ui/detail-page';
import { Modal } from '@/core/ui/modal';
import { PageHeader } from '@/core/ui/page-header';
import { SupplierPaymentForm } from '../../purchases/supplier-payment-form';
import { useSaveSupplier, useSupplier } from '../api';
import { DeactivateDialog } from '../shared/deactivate-dialog';
import { ActivePill, Balance, Money, useNameOf, useRecordDates } from '../shared/display';
import { DetailSkeleton, FormSkeleton, LoadError, Notice } from '../shared/states';
import type { Supplier } from '../types';
import { SupplierCreditLimit, hasSupplierDueFields } from './suppliers-list';
import { SupplierForm } from './supplier-form';
import { StatementPrintLink } from '../../statements/print-link';

function PrincipalBadge() {
  const t = useTranslations('dealership.suppliers');
  return (
    <span className="rounded-full border border-border px-2 py-0.5 text-xs font-medium text-fg-muted">
      {t('principal')}
    </span>
  );
}

export function SupplierDetail({
  slug,
  businessId,
  id,
  tabs,
}: {
  slug: string;
  businessId: string;
  id: string;
  /** The Details | Ledger tabs (a server component), shown under the hero. */
  tabs?: ReactNode;
}) {
  const query = useSupplier(slug, businessId, id);
  if (query.isPending) return <DetailSkeleton lines={4} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  return <SupplierView slug={slug} businessId={businessId} supplier={query.data} tabs={tabs} />;
}

function SupplierView({
  slug,
  businessId,
  supplier: s,
  tabs,
}: {
  slug: string;
  businessId: string;
  supplier: Supplier;
  tabs?: ReactNode;
}) {
  const t = useTranslations('dealership');
  const nameOf = useNameOf();
  const recordDates = useRecordDates();
  const saved = useSearchParams().get('saved');
  const canManage = useCan('supplier.manage');
  const canSeeDue = useCan('supplier.due.view');
  const canDeactivate = useCan('supplier.deactivate');
  const canPay = useCan('supplier.payment.create');
  const canSeeLedger = useCan('supplier.due.view');
  const save = useSaveSupplier(slug, businessId);
  const [confirming, setConfirming] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [notice, setNotice] = useState<string | null>(
    saved === 'created' ? t('common.created') : saved === 'updated' ? t('common.saved') : null,
  );
  const home = `/b/${encodeURIComponent(slug)}`;
  const base = `${home}/suppliers`;

  const info: DetailField[] = [
    { icon: <Tag />, label: t('common.nameEn'), value: s.nameEn },
    { icon: <Languages />, label: t('common.nameBn'), value: s.nameBn },
    { icon: <Phone />, label: t('common.phone'), value: s.phone ?? '—' },
    { icon: <MapPin />, label: t('common.address'), value: s.address ?? '—' },
  ];

  // Only what the API sent (supplier.due.view); otherwise these rows do not exist. Credit limit
  // and the current due are a KPI card above, so they are not repeated here.
  const account: DetailField[] = [
    ...(hasSupplierDueFields(s) && s.openingBalance !== undefined
      ? [
          {
            icon: <History />,
            label: t('suppliers.openingBalance'),
            value: <Balance value={s.openingBalance} />,
          },
        ]
      : []),
    ...(hasSupplierDueFields(s) && s.purchasedAmount !== undefined
      ? [
          {
            icon: <Truck />,
            label: t('suppliers.purchasedAmount'),
            value: <Money value={s.purchasedAmount} />,
          },
        ]
      : []),
    ...(hasSupplierDueFields(s) && s.paidAmount !== undefined
      ? [
          {
            icon: <CircleCheck />,
            label: t('suppliers.paidAmount'),
            value: <Money value={s.paidAmount} />,
          },
        ]
      : []),
  ];

  const more = presentItems([
    canPay && {
      key: 'pay',
      label: t('purchases.payments.new'),
      icon: <Wallet aria-hidden className="size-4" />,
      onSelect: () => (setNotice(null), setShowPayment(true)),
    },
    canDeactivate && {
      key: 'status',
      label: s.isActive ? t('common.deactivate') : t('common.activate'),
      icon: <Power aria-hidden className="size-4" />,
      tone: s.isActive ? ('danger' as const) : undefined,
      onSelect: () => (setNotice(null), setConfirming(true)),
    },
  ]);

  return (
    <DetailPage>
      <Breadcrumbs
        homeHref={home}
        items={[{ label: t('nav.suppliers'), href: base }, { label: nameOf(s) }]}
      />
      <DetailHero
        icon={<Truck />}
        title={nameOf(s)}
        subtitle={
          <>
            {t('common.code')}: <span className="font-mono">{s.code}</span>
          </>
        }
        status={<ActivePill active={s.isActive} />}
        extra={
          <>
            {s.isPrincipal ? <PrincipalBadge /> : null}
            {canSeeDue ? (
              <StatementPrintLink
                href={`/b/${encodeURIComponent(slug)}/suppliers/${s.id}/ledger/print`}
              />
            ) : null}
          </>
        }
        primaryAction={
          canManage ? (
            <ItemButton
              item={{
                key: 'edit',
                label: t('common.edit'),
                href: `${base}/${s.id}/edit`,
                icon: <Pencil aria-hidden className="size-4" />,
              }}
            />
          ) : null
        }
        moreItems={more}
      />
      {tabs}
      <Notice>{notice}</Notice>
      {hasSupplierDueFields(s) ? (
        <DetailStats>
          <DetailStat
            emphasis
            icon={<Wallet />}
            label={t('suppliers.ledgerBalance')}
            value={<Balance value={s.currentBalance} className="font-semibold" />}
            href={canSeeLedger ? `${base}/${s.id}/ledger` : undefined}
            linkLabel={t('purchases.ledger.tabLedger')}
          />
          {s.creditLimit !== undefined ? (
            <DetailStat
              icon={<CreditCard />}
              hue="purple"
              label={t('suppliers.creditLimit')}
              value={<SupplierCreditLimit value={s.creditLimit} />}
            />
          ) : null}
          {s.creditLimit !== undefined && s.creditLimit !== null && s.availableCredit ? (
            <DetailStat
              icon={<Gauge />}
              hue="green"
              label={t('suppliers.availableCredit')}
              value={<Money value={s.availableCredit} className="font-semibold" />}
              note={
                <CreditUsageNote
                  percent={s.creditUsagePercent}
                  availableCredit={s.availableCredit}
                />
              }
            />
          ) : null}
        </DetailStats>
      ) : null}
      <DetailSections>
        <DetailSection icon={<Truck />} title={t('common.sections.supplierInfo')} rows={info} />
        {account.length > 0 ? (
          <DetailSection
            icon={<CircleCheck />}
            title={t('common.sections.account')}
            rows={account}
          />
        ) : null}
      </DetailSections>
      <DetailMeta items={recordDates(s)} />
      <DeactivateDialog
        open={confirming}
        name={nameOf(s)}
        currentlyActive={s.isActive}
        onCancel={() => setConfirming(false)}
        onConfirm={async (reason) => {
          await save.mutateAsync({ id: s.id, body: { isActive: !s.isActive, reason } });
          setConfirming(false);
          setNotice(t('common.statusChanged'));
        }}
      />
      {showPayment ? (
        <Modal open title={t('purchases.payments.newTitle')} onClose={() => setShowPayment(false)}>
          <SupplierPaymentForm
            slug={slug}
            businessId={businessId}
            supplierId={s.id}
            onSaved={(message) => {
              setShowPayment(false);
              setNotice(message);
            }}
          />
        </Modal>
      ) : null}
    </DetailPage>
  );
}

/**
 * Share of the credit limit the current due takes, with a thin bar and the share in words.
 * Under the limit: a brand-coloured bar and "Used 35.4%". Reached the limit (`availableCredit`
 * is "0.00"): a full red bar and "Buying on credit is off · the limit is reached", because the
 * API (409 `SUPPLIER_DUE_TOO_LARGE`) will not let a credit purchase through from here — paying
 * in full is still allowed. Over the limit (a historical state the API will not create afresh):
 * the same off line, naming the overshoot. Only rendered when there is a limit and a share: the
 * caller decides whether the card itself is drawn. All inline spans so the `<p>` from
 * `DetailStat.note` stays valid HTML.
 */
function CreditUsageNote({
  percent,
  availableCredit,
}: {
  percent: string | null | undefined;
  availableCredit: string;
}) {
  const t = useTranslations('dealership.suppliers');
  const locale = useLocale() as Locale;
  const format = useFormat();
  if (percent === null || percent === undefined) return null;
  const share = Number(percent);
  if (!Number.isFinite(share)) return null;
  const roomLeft = Number(availableCredit);
  const creditOff = Number.isFinite(roomLeft) && roomLeft <= 0;
  const barWidth = Math.min(100, Math.max(0, share));
  return (
    <span className="flex flex-col gap-1">
      <span aria-hidden className="h-1 w-full overflow-hidden rounded-full bg-[var(--dash-border)]">
        <span
          className={cn(
            'block h-full rounded-full',
            creditOff ? 'bg-danger' : 'bg-[var(--dash-green-accent)]',
          )}
          style={{ width: `${barWidth}%` }}
        />
      </span>
      <span className={cn('tabular-nums', creditOff && 'font-medium text-danger')}>
        {creditOff
          ? roomLeft < 0
            ? t('creditOffOverLimit', { amount: format.money(absoluteMoney(availableCredit)) })
            : t('creditOffAtLimit')
          : t('creditUsage', {
              percent: formatNumber(share, locale, { maximumFractionDigits: 1 }),
            })}
      </span>
    </span>
  );
}

export function SupplierEdit({
  slug,
  businessId,
  id,
}: {
  slug: string;
  businessId: string;
  id: string;
}) {
  const t = useTranslations('dealership.suppliers');
  const nameOf = useNameOf();
  const query = useSupplier(slug, businessId, id);
  if (query.isPending) return <FormSkeleton />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  return (
    <>
      <PageHeader
        title={t('editTitle', { name: nameOf(query.data) })}
        description={query.data.code}
      />
      <SupplierForm
        key={query.data.updatedAt}
        slug={slug}
        businessId={businessId}
        supplier={query.data}
      />
    </>
  );
}
