'use client';

import {
  CircleCheck,
  CreditCard,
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
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { useCan } from '@/core/auth/can';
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

  // Only what the API sent (supplier.due.view); otherwise these rows do not exist.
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
    ...(hasSupplierDueFields(s) && s.creditLimit !== undefined
      ? [
          {
            icon: <CreditCard />,
            label: t('suppliers.creditLimit'),
            value: <SupplierCreditLimit value={s.creditLimit} />,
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
            label={t('suppliers.currentBalance')}
            value={<Balance value={s.currentBalance} className="font-semibold" />}
            href={canSeeLedger ? `${base}/${s.id}/ledger` : undefined}
            linkLabel={t('purchases.ledger.tabLedger')}
          />
          {s.purchasedAmount !== undefined ? (
            <DetailStat
              icon={<Truck />}
              hue="purple"
              label={t('suppliers.purchasedAmount')}
              value={<Money value={s.purchasedAmount} className="font-medium" />}
            />
          ) : null}
          {s.paidAmount !== undefined ? (
            <DetailStat
              icon={<CircleCheck />}
              hue="green"
              label={t('suppliers.paidAmount')}
              value={<Money value={s.paidAmount} className="font-semibold" />}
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
