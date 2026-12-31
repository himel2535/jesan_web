'use client';

import { Tags } from 'lucide-react';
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
import { ActiveBadge, StatusBadge, useNameOf } from '../../master-data/shared/display';
import { DetailsLink, RowActions } from '../../master-data/shared/row-actions';
import { ListSkeleton, LoadError, Notice } from '../../master-data/shared/states';
import type { ActiveFilter } from '../../master-data/types';
import { useExpenseCategories, useSaveExpenseCategory } from '../api';
import { useExpenseCategoryRequestTarget } from '../correction';
import type { ExpenseCategory } from '../types';
import { ExpenseCategoryDialog } from './expense-category-dialog';

/**
 * Expense types: a small, unpaged list (`expense.category.manage`). Each row has a visible
 * Details link and an Actions menu: Edit and Deactivate/Activate (reason required). No hard
 * delete — an already-used type keeps showing on its old expenses.
 */
export function ExpenseCategoriesPanel({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.expenses.categories');
  const tc = useTranslations('dealership.common');
  const format = useFormat();
  const nameOf = useNameOf();
  const isDesktop = useIsDesktop();
  const canManage = useCan('expense.category.manage');
  const [active, setActive] = useState<ActiveFilter>('all');
  const query = useExpenseCategories(slug, businessId, active, 'newest');
  const save = useSaveExpenseCategory(slug, businessId);
  const [editing, setEditing] = useState<ExpenseCategory | 'new' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const requestTargetOf = useExpenseCategoryRequestTarget();
  const base = `/b/${encodeURIComponent(slug)}/expenses/categories`;

  const actions = (category: ExpenseCategory, variant?: 'link') => (
    <>
      <DetailsLink href={`${base}/${category.id}`} name={nameOf(category)} variant={variant} />
      <RowActions
        name={nameOf(category)}
        isActive={category.isActive}
        onEdit={canManage ? () => (setNotice(null), setEditing(category)) : undefined}
        canDeactivate={canManage && !category.isSystem}
        onToggleActive={async (reason) => {
          await save.mutateAsync({
            id: category.id,
            body: { isActive: !category.isActive, reason },
          });
          setNotice(tc('statusChanged'));
        }}
        requestTarget={requestTargetOf(category)}
        onRequestSent={setNotice}
      />
    </>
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
        <EmptyState icon={Tags} title={t('emptyTitle')} description={t('emptyDescription')} />
      ) : isDesktop ? (
        <div className={table.wrap}>
          <table className={table.table}>
            <thead className={table.head}>
              <tr>
                <th scope="col" className={table.th}>
                  {t('sortOrder')}
                </th>
                <th scope="col" className={table.th}>
                  {tc('nameEn')}
                </th>
                <th scope="col" className={table.th}>
                  {tc('nameBn')}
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
              {query.data.map((category) => (
                <tr key={category.id} className={table.row}>
                  <td className={cn(table.td, 'tabular-nums')}>
                    {format.number(category.sortOrder)}
                  </td>
                  <th scope="row" className={cn(table.td, 'font-medium')}>
                    {category.nameEn}
                  </th>
                  <td className={table.td}>{category.nameBn}</td>
                  <td className={table.td}>
                    <StatusBadge active={category.isActive} />
                  </td>
                  <td className={cn(table.td, 'py-2')}>
                    <div className="flex items-center justify-end gap-1">{actions(category)}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <CardList>
          {query.data.map((category) => (
            <MobileCard
              key={category.id}
              href={`${base}/${category.id}`}
              title={nameOf(category)}
              meta={`${t('sortOrder')}: ${format.number(category.sortOrder)}`}
              badge={<ActiveBadge active={category.isActive} />}
              actions={actions(category, 'link')}
            />
          ))}
        </CardList>
      )}

      {editing ? (
        <ExpenseCategoryDialog
          category={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={setNotice}
          slug={slug}
          businessId={businessId}
        />
      ) : null}
    </div>
  );
}
