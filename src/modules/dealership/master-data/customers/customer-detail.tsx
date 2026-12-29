'use client';

import {
  CircleCheck,
  CreditCard,
  History,
  Languages,
  MapPin,
  Package,
  Pencil,
  Phone,
  Power,
  Store,
  Truck,
  User,
  Wallet,
  Map as MapIcon,
  UserRound,
} from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { useRequestChange } from '@/core/approvals/request-dialog';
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
  presentItems,
  type DetailField,
} from '@/core/ui/detail-page';
import { Modal } from '@/core/ui/modal';
import { PageHeader } from '@/core/ui/page-header';
import { CollectionForm } from '../../sales/collections/collection-form';
import { useCustomer, useSaveCustomer } from '../api';
import { useCustomerRequestTarget } from '../shared/correction';
import { DeactivateDialog } from '../shared/deactivate-dialog';
import { ActivePill, Balance, Money, useNameOf, useRecordDates } from '../shared/display';
import { DetailSkeleton, FormSkeleton, LoadError, Notice } from '../shared/states';
import type { Customer } from '../types';
import { CreditLimit, hasDueFields } from './customers-list';
import { CustomerForm } from './customer-form';
import { StatementPrintLink } from '../../statements/print-link';

export function CustomerDetail({
  slug,
  businessId,
  id,
  tabs,
}: {
  slug: string;
  businessId: string;
  id: string;
  /** The Details | Ledger | Activity tabs (a server component), shown under the hero. */
  tabs?: ReactNode;
}) {
  const query = useCustomer(slug, businessId, id);
  if (query.isPending) return <DetailSkeleton lines={5} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  return <CustomerView slug={slug} businessId={businessId} customer={query.data} tabs={tabs} />;
}

function CustomerView({
  slug,
  businessId,
  customer: c,
  tabs,
}: {
  slug: string;
  businessId: string;
  customer: Customer;
  tabs?: ReactNode;
}) {
  const t = useTranslations('dealership');
  const format = useFormat();
  const nameOf = useNameOf();
  const recordDates = useRecordDates();
  const saved = useSearchParams().get('saved');
  const canManage = useCan('customer.manage');
  const canSeeDue = useCan('customer.due.view');
  const canDeactivate = useCan('customer.deactivate');
  const canCollect = useCan('collection.create');
  const canSeeLedger = useCan('customer.due.view');
  const canSeeDeliveries = useCan('delivery.view');
  const canSeeCollections = useCan('collection.view');
  const save = useSaveCustomer(slug, businessId);
  const requestTarget = useCustomerRequestTarget(c);
  const [confirming, setConfirming] = useState(false);
  const [showCollection, setShowCollection] = useState(false);
  const [notice, setNotice] = useState<string | null>(
    saved === 'created' ? t('common.created') : saved === 'updated' ? t('common.saved') : null,
  );
  const request = useRequestChange(slug, requestTarget, setNotice);
  const home = `/b/${encodeURIComponent(slug)}`;
  const base = `${home}/customers`;
  const filterBy = `customerId=${encodeURIComponent(c.id)}`;

  const info: DetailField[] = [
    { icon: <User />, label: t('common.nameEn'), value: c.nameEn },
    { icon: <Languages />, label: t('common.nameBn'), value: c.nameBn ?? '—' },
    {
      icon: <Phone />,
      label: t('common.phone'),
      value: <span className="tabular-nums">{c.phone}</span>,
    },
    { icon: <MapPin />, label: t('common.address'), value: c.address ?? '—' },
    {
      icon: <MapIcon />,
      label: t('territory.place'),
      // Zone › Territory › Area › Route › Market: only the levels the customer is placed in.
      value:
        [c.zone, c.territory, c.area, c.route, c.market]
          .filter((place) => place != null)
          .map((place) => nameOf(place))
          .join(' › ') || '—',
    },
    ...(c.sr !== undefined
      ? [{ icon: <UserRound />, label: t('sr.salesman'), value: c.sr?.name ?? t('sr.none') }]
      : []),
  ];

  // Only what the API sent (customer.due.view); otherwise these rows do not exist.
  const account: DetailField[] = [
    ...(c.pendingDeliveryQuantity !== undefined
      ? [
          {
            icon: <Package />,
            label: t('sales.ledger.pendingDeliveryQuantity'),
            value: (
              <span className="tabular-nums">{format.quantity(c.pendingDeliveryQuantity)}</span>
            ),
          },
        ]
      : []),
    ...(hasDueFields(c) && c.openingBalance !== undefined
      ? [
          {
            icon: <History />,
            label: t('customers.openingBalance'),
            value: <Balance value={c.openingBalance} />,
          },
        ]
      : []),
    ...(hasDueFields(c) && c.creditLimit !== undefined
      ? [
          {
            icon: <CreditCard />,
            label: t('customers.creditLimit'),
            value: <CreditLimit value={c.creditLimit} />,
          },
        ]
      : []),
  ];

  const more = presentItems([
    canCollect && {
      key: 'collect',
      label: t('sales.collections.new'),
      icon: <Wallet aria-hidden className="size-4" />,
      onSelect: () => (setNotice(null), setShowCollection(true)),
    },
    request.item,
    canDeactivate && {
      key: 'status',
      label: c.isActive ? t('common.deactivate') : t('common.activate'),
      icon: <Power aria-hidden className="size-4" />,
      tone: c.isActive ? ('danger' as const) : undefined,
      onSelect: () => (setNotice(null), setConfirming(true)),
    },
  ]);

  return (
    <DetailPage>
      <Breadcrumbs
        homeHref={home}
        items={[{ label: t('nav.customers'), href: base }, { label: nameOf(c) }]}
      />
      <DetailHero
        icon={<Store />}
        title={nameOf(c)}
        subtitle={
          <>
            {t('common.code')}: <span className="font-mono">{c.code}</span>
          </>
        }
        status={<ActivePill active={c.isActive} />}
        extra={
          canSeeDue ? (
            <StatementPrintLink
              href={`/b/${encodeURIComponent(slug)}/customers/${c.id}/ledger/print`}
            />
          ) : null
        }
        primaryAction={
          canManage ? (
            <ItemButton
              item={{
                key: 'edit',
                label: t('common.edit'),
                href: `${base}/${c.id}/edit`,
                icon: <Pencil aria-hidden className="size-4" />,
              }}
            />
          ) : null
        }
        moreItems={more}
      />
      {tabs}
      <Notice>{notice}</Notice>
      {hasDueFields(c) ? (
        <DetailStats>
          <DetailStat
            emphasis
            icon={<Wallet />}
            label={t('customers.currentBalance')}
            value={<Balance value={c.currentBalance} className="font-semibold" />}
            href={canSeeLedger ? `${base}/${c.id}/ledger` : undefined}
            linkLabel={t('sales.ledger.tabLedger')}
          />
          {c.deliveredAmount !== undefined ? (
            <DetailStat
              icon={<Truck />}
              hue="purple"
              label={t('sales.ledger.deliveredAmount')}
              value={<Money value={c.deliveredAmount} className="font-medium" />}
              href={canSeeDeliveries ? `${home}/deliveries?${filterBy}` : undefined}
              linkLabel={t('nav.deliveries')}
            />
          ) : null}
          {c.collectedAmount !== undefined ? (
            <DetailStat
              icon={<CircleCheck />}
              hue="green"
              label={t('sales.ledger.collectedAmount')}
              value={<Money value={c.collectedAmount} className="font-semibold" />}
              href={canSeeCollections ? `${home}/collections?${filterBy}` : undefined}
              linkLabel={t('nav.collections')}
            />
          ) : null}
        </DetailStats>
      ) : null}
      <DetailSections>
        <DetailSection icon={<User />} title={t('common.sections.customerInfo')} rows={info} />
        {account.length > 0 ? (
          <DetailSection
            icon={<CircleCheck />}
            title={t('common.sections.account')}
            rows={account}
          />
        ) : null}
      </DetailSections>
      <DetailMeta items={recordDates(c)} />
      {request.dialog}
      <DeactivateDialog
        open={confirming}
        name={nameOf(c)}
        currentlyActive={c.isActive}
        onCancel={() => setConfirming(false)}
        onConfirm={async (reason) => {
          await save.mutateAsync({ id: c.id, body: { isActive: !c.isActive, reason } });
          setConfirming(false);
          setNotice(t('common.statusChanged'));
        }}
      />
      {showCollection ? (
        <Modal
          open
          title={t('sales.collections.newTitle')}
          onClose={() => setShowCollection(false)}
        >
          <CollectionForm
            slug={slug}
            businessId={businessId}
            customerId={c.id}
            onSaved={(message) => {
              setShowCollection(false);
              setNotice(message);
            }}
          />
        </Modal>
      ) : null}
    </DetailPage>
  );
}

export function CustomerEdit({
  slug,
  businessId,
  id,
}: {
  slug: string;
  businessId: string;
  id: string;
}) {
  const t = useTranslations('dealership.customers');
  const nameOf = useNameOf();
  const query = useCustomer(slug, businessId, id);
  if (query.isPending) return <FormSkeleton />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  return (
    <>
      <PageHeader
        title={t('editTitle', { name: nameOf(query.data) })}
        description={query.data.code}
      />
      <CustomerForm
        key={query.data.updatedAt}
        slug={slug}
        businessId={businessId}
        customer={query.data}
      />
    </>
  );
}
