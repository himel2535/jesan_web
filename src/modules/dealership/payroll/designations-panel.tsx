'use client';

import { BadgeCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useCan } from '@/core/auth/can';
import { useFormat } from '@/core/i18n/use-format';
import { cn } from '@/core/ui/cn';
import { EmptyState } from '@/core/ui/empty-state';
import { FilterBar, FilterSelect } from '@/core/ui/filter-bar';
import { table } from '@/core/ui/list';
import { CardList, MobileCard } from '@/core/ui/mobile-card';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { ActiveBadge, StatusBadge, useNameOf } from '../master-data/shared/display';
import { RowActions } from '../master-data/shared/row-actions';
import { ListSkeleton, LoadError, Notice } from '../master-data/shared/states';
import type { ActiveFilter } from '../master-data/types';
import { useDesignations, useSaveDesignation } from './api';
import { useDesignationRequestTarget } from './correction';
import { DesignationDialog } from './designation-dialog';
import type { Designation } from './types';

/**
 * Designations: a small, unpaged list (`employee.designation.manage` to add or rename,
 * `employee.deactivate` to turn one off). No hard delete — a designation a
 * person has had keeps showing on their record. There is no money here: each person's pay is
 * their own, set on their own page.
 */
export function DesignationsPanel({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.payroll.designations');
  const tc = useTranslations('dealership.common');
  const te = useTranslations('dealership.expenses.categories');
  const format = useFormat();
  const nameOf = useNameOf();
  const isDesktop = useIsDesktop();
  const canManage = useCan('employee.designation.manage');
  // Turning a designation off is its own permission (docs/API.md §১৪-ছ).
  const canDeactivate = useCan('employee.deactivate');
  const [active, setActive] = useState<ActiveFilter>('all');
  const query = useDesignations(slug, businessId, active);
  const save = useSaveDesignation(slug, businessId);
  const [editing, setEditing] = useState<Designation | 'new' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const requestTargetOf = useDesignationRequestTarget();

  const actions = (d: Designation) => (
    <RowActions
      name={nameOf(d)}
      isActive={d.isActive}
      onEdit={canManage ? () => (setNotice(null), setEditing(d)) : undefined}
      canDeactivate={canDeactivate}
      onToggleActive={async (reason) => {
        await save.mutateAsync({ id: d.id, body: { isActive: !d.isActive, reason } });
        setNotice(tc('statusChanged'));
      }}
      requestTarget={requestTargetOf(d)}
      onRequestSent={setNotice}
    />
  );

  return (
    <div className="space-y-2">
      <FilterBar
        search={
          <p className="hidden min-w-0 self-center text-sm text-fg-muted md:block">{t('intro')}</p>
        }
        create={
          canManage
            ? { label: t('new'), onClick: () => (setNotice(null), setEditing('new')) }
            : null
        }
        onClearAll={() => setActive('all')}
      >
        <FilterSelect
          label={tc('statusFilter')}
          value={active}
          defaultValue="all"
          onChange={(value) => setActive(value as ActiveFilter)}
        >
          <option value="all">{tc('all')}</option>
          <option value="true">{tc('active')}</option>
          <option value="false">{tc('inactive')}</option>
        </FilterSelect>
      </FilterBar>
      <Notice>{notice}</Notice>

      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : query.data.length === 0 ? (
        <EmptyState icon={BadgeCheck} title={t('emptyTitle')} description={t('emptyDescription')} />
      ) : isDesktop ? (
        <div className={table.wrap}>
          <table className={table.table}>
            <thead className={table.head}>
              <tr>
                <th scope="col" className={table.th}>
                  {te('sortOrder')}
                </th>
                <th scope="col" className={table.th}>
                  {tc('nameEn')}
                </th>
                <th scope="col" className={table.th}>
                  {tc('nameBn')}
                </th>
                <th scope="col" className={cn(table.th, 'text-right')}>
                  {t('employeeCount')}
                </th>
                <th scope="col" className={table.th}>
                  {tc('status')}
                </th>
                <th scope="col" className={cn(table.th, 'text-right')}>
                  {tc('actions')}
                </th>
              </tr>
            </thead>
            <tbody>
              {query.data.map((d) => (
                <tr key={d.id} className={table.row}>
                  <td className={cn(table.td, 'tabular-nums')}>{format.number(d.sortOrder)}</td>
                  <th scope="row" className={cn(table.td, 'font-medium')}>
                    {d.nameEn}
                  </th>
                  <td className={table.td}>{d.nameBn}</td>
                  <td className={cn(table.td, 'text-right tabular-nums')}>
                    {format.number(d.employeeCount)}
                  </td>
                  <td className={table.td}>
                    <StatusBadge active={d.isActive} />
                  </td>
                  <td className={cn(table.td, 'py-2')}>
                    <div className="flex items-center justify-end gap-1">{actions(d)}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <CardList>
          {query.data.map((d) => (
            <MobileCard
              key={d.id}
              title={nameOf(d)}
              meta={`${t('employeeCount')}: ${format.number(d.employeeCount)}`}
              badge={<ActiveBadge active={d.isActive} />}
              actions={actions(d)}
            />
          ))}
        </CardList>
      )}

      {editing ? (
        <DesignationDialog
          designation={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={setNotice}
          slug={slug}
          businessId={businessId}
        />
      ) : null}
    </div>
  );
}
