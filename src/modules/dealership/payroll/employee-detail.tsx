'use client';

import {
  BadgeCheck,
  CalendarDays,
  CreditCard,
  History,
  IdCard,
  MapPin,
  Pencil,
  Phone,
  Power,
  User,
  UserRound,
  Wallet,
} from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useRequestChange } from '@/core/approvals/request-dialog';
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
import { PageHeader } from '@/core/ui/page-header';
import { useBusinessDay } from '../expenses/shared';
import { DeactivateDialog } from '../master-data/shared/deactivate-dialog';
import { ActivePill, Money, useNameOf, useRecordDates } from '../master-data/shared/display';
import { DetailSkeleton, FormSkeleton, LoadError, Notice } from '../master-data/shared/states';
import { useEmployee, useSetEmployeeActive } from './api';
import { useEmployeeRequestTarget } from './correction';
import { EmployeeForm } from './employee-form';
import { SalaryHistory } from './salary-history';
import { SetSalaryDialog } from './set-salary-dialog';
import { hasSalary } from './employees-list';
import type { Employee } from './types';

export function EmployeeDetail({
  slug,
  businessId,
  id,
}: {
  slug: string;
  businessId: string;
  id: string;
}) {
  const query = useEmployee(slug, businessId, id);
  if (query.isPending) return <DetailSkeleton lines={5} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  return <EmployeeView slug={slug} businessId={businessId} employee={query.data} />;
}

function EmployeeView({
  slug,
  businessId,
  employee: e,
}: {
  slug: string;
  businessId: string;
  employee: Employee;
}) {
  const t = useTranslations('dealership.payroll');
  const tc = useTranslations('dealership.common');
  const tn = useTranslations('dealership.nav');
  const day = useBusinessDay();
  const nameOf = useNameOf();
  const recordDates = useRecordDates();
  const saved = useSearchParams().get('saved');
  const canManage = useCan('employee.manage');
  const canSeeSalary = useCan('employee.salary.view');
  const canEditSalary = useCan('employee.salary.edit');
  const canDeactivate = useCan('employee.deactivate');
  const canPay = useCan('salary.payment.create');
  const setActive = useSetEmployeeActive(slug, businessId);
  const requestTargetOf = useEmployeeRequestTarget();
  const [confirming, setConfirming] = useState(false);
  const [settingSalary, setSettingSalary] = useState(false);
  const [notice, setNotice] = useState<string | null>(
    saved === 'created' ? t('form.created') : saved === 'updated' ? t('form.updated') : null,
  );
  const request = useRequestChange(slug, requestTargetOf(e), setNotice);
  const home = `/b/${encodeURIComponent(slug)}`;
  const base = `${home}/employees`;

  const info: DetailField[] = [
    { icon: <User />, label: tc('name'), value: e.name },
    { icon: <BadgeCheck />, label: t('designation'), value: nameOf(e.designation) },
    {
      icon: <Phone />,
      label: tc('phone'),
      value: <span className="tabular-nums">{e.phone ?? '—'}</span>,
    },
    {
      icon: <CalendarDays />,
      label: t('joiningDate'),
      value: day(e.joiningDate),
    },
    {
      icon: <CreditCard />,
      label: t('nid'),
      value: <span className="tabular-nums">{e.nid ?? '—'}</span>,
    },
    { icon: <MapPin />, label: tc('address'), value: e.address ?? '—' },
    ...(e.note ? [{ icon: <History />, label: t('note'), value: e.note }] : []),
    ...(e.user
      ? [{ icon: <UserRound />, label: t('user'), value: e.user.name }]
      : [{ icon: <UserRound />, label: t('user'), value: t('userNone') }]),
  ];

  const more = presentItems([
    // Straight from the person to paying them: the form takes the employee from the query.
    canPay && e.isActive
      ? {
          key: 'pay',
          label: t('detail.paySalary'),
          icon: <Wallet aria-hidden className="size-4" />,
          href: `${home}/salary-payments/new?employeeId=${encodeURIComponent(e.id)}`,
        }
      : false,
    canEditSalary && canSeeSalary
      ? {
          key: 'salary',
          label: t('detail.setSalary'),
          icon: <Wallet aria-hidden className="size-4" />,
          onSelect: () => (setNotice(null), setSettingSalary(true)),
        }
      : false,
    request.item,
    canDeactivate && {
      key: 'status',
      label: e.isActive ? tc('deactivate') : tc('activate'),
      icon: <Power aria-hidden className="size-4" />,
      tone: e.isActive ? ('danger' as const) : undefined,
      onSelect: () => (setNotice(null), setConfirming(true)),
    },
  ]);

  return (
    <DetailPage>
      <Breadcrumbs
        homeHref={home}
        items={[{ label: tn('employees'), href: base }, { label: e.name }]}
      />
      <DetailHero
        icon={<IdCard />}
        title={e.name}
        subtitle={
          <>
            {tc('code')}: <span className="font-mono">{e.code}</span>
          </>
        }
        status={<ActivePill active={e.isActive} />}
        primaryAction={
          canManage ? (
            <ItemButton
              item={{
                key: 'edit',
                label: tc('edit'),
                href: `${base}/${e.id}/edit`,
                icon: <Pencil aria-hidden className="size-4" />,
              }}
            />
          ) : null
        }
        moreItems={more}
      />
      <Notice>{notice}</Notice>
      {hasSalary(e) ? (
        <DetailStats>
          <DetailStat
            emphasis
            icon={<Wallet />}
            label={t('monthlySalary')}
            value={<Money value={e.monthlySalary} className="font-semibold" />}
          />
        </DetailStats>
      ) : null}
      <DetailSections>
        <DetailSection icon={<User />} title={t('detail.details')} rows={info} />
      </DetailSections>
      {canSeeSalary ? <SalaryHistory slug={slug} businessId={businessId} id={e.id} /> : null}
      {!e.isActive && e.inactiveReason ? (
        <p className="rounded-card border border-border bg-surface-muted px-3 py-2 text-sm">
          <span className="font-medium">{tc('reason')}:</span> {e.inactiveReason}
        </p>
      ) : null}
      <DetailMeta items={recordDates(e)} />
      {request.dialog}
      <DeactivateDialog
        open={confirming}
        name={e.name}
        currentlyActive={e.isActive}
        onCancel={() => setConfirming(false)}
        onConfirm={async (reason) => {
          await setActive.mutateAsync({ id: e.id, active: !e.isActive, reason });
          setConfirming(false);
          setNotice(tc('statusChanged'));
        }}
      />
      {settingSalary ? (
        <SetSalaryDialog
          slug={slug}
          businessId={businessId}
          employee={e}
          open
          onClose={() => setSettingSalary(false)}
          onSaved={setNotice}
        />
      ) : null}
    </DetailPage>
  );
}

export function EmployeeEdit({
  slug,
  businessId,
  id,
}: {
  slug: string;
  businessId: string;
  id: string;
}) {
  const t = useTranslations('dealership.payroll');
  const query = useEmployee(slug, businessId, id);
  if (query.isPending) return <FormSkeleton />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  return (
    <>
      <PageHeader title={t('editTitle', { name: query.data.name })} description={query.data.code} />
      <EmployeeForm
        key={query.data.updatedAt}
        slug={slug}
        businessId={businessId}
        employee={query.data}
      />
    </>
  );
}
