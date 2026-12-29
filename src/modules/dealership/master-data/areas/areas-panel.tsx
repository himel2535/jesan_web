'use client';

import { MapPin } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useCan } from '@/core/auth/can';
import { useFormat } from '@/core/i18n/use-format';
import { Button } from '@/core/ui/button';
import { EmptyState } from '@/core/ui/empty-state';
import { cn } from '@/core/ui/cn';
import { inputClass } from '@/core/ui/text-field';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { FilterBar, table } from '@/core/ui/list';
import { useAreas, useSaveArea } from '../api';
import { StatusBadge, useNameOf } from '../shared/display';
import { DetailsLink, RowActions } from '../shared/row-actions';
import { ListSkeleton, LoadError, Notice } from '../shared/states';
import type { ActiveFilter, Area } from '../types';
import { AreaDialog } from './area-dialog';

/**
 * Area list (small, no pages). Each row has a visible Details link and an Actions menu:
 * Edit (`territory.manage`) and Deactivate/Activate (`customer.deactivate`, reason required).
 * Areas have no change-request flow (no backend handler): without the permission, no action shows.
 */
export function AreasPanel({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership');
  const format = useFormat();
  const nameOf = useNameOf();
  const isDesktop = useIsDesktop();
  const canManage = useCan('territory.manage');
  const canDeactivate = useCan('customer.deactivate');
  const [active, setActive] = useState<ActiveFilter>('all');
  const query = useAreas(slug, businessId, active, 'newest');
  const save = useSaveArea(slug, businessId);
  const [editing, setEditing] = useState<Area | 'new' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const base = `/b/${encodeURIComponent(slug)}/customers/areas`;

  const actions = (area: Area) => (
    <>
      <DetailsLink href={`${base}/${area.id}`} name={nameOf(area)} />
      <RowActions
        name={nameOf(area)}
        isActive={area.isActive}
        onEdit={canManage ? () => (setNotice(null), setEditing(area)) : undefined}
        canDeactivate={canDeactivate}
        onToggleActive={async (reason) => {
          await save.mutateAsync({ id: area.id, body: { isActive: !area.isActive, reason } });
          setNotice(t('common.statusChanged'));
        }}
      />
    </>
  );

  return (
    <div className="space-y-2">
      <FilterBar
        action={
          canManage ? (
            <Button onClick={() => (setNotice(null), setEditing('new'))}>{t('areas.new')}</Button>
          ) : null
        }
      >
        <p className="min-w-0 self-center text-sm text-fg-muted">{t('areas.intro')}</p>
        <label className="text-sm font-medium">
          <span className="mb-1.5 block">{t('common.statusFilter')}</span>
          <select
            value={active}
            onChange={(e) => setActive(e.target.value as ActiveFilter)}
            className={inputClass}
          >
            <option value="all">{t('common.all')}</option>
            <option value="true">{t('common.active')}</option>
            <option value="false">{t('common.inactive')}</option>
          </select>
        </label>
      </FilterBar>
      <Notice>{notice}</Notice>

      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : query.data.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title={t('areas.emptyTitle')}
          description={t('areas.emptyDescription')}
        />
      ) : isDesktop ? (
        <div className={table.wrap}>
          <table className={table.table}>
            <thead className={table.head}>
              <tr>
                <th scope="col" className={table.th}>
                  {t('areas.sortOrder')}
                </th>
                <th scope="col" className={table.th}>
                  {t('common.nameEn')}
                </th>
                <th scope="col" className={table.th}>
                  {t('common.nameBn')}
                </th>
                <th scope="col" className={table.th}>
                  {t('common.status')}
                </th>
                <th scope="col" className={cn(table.th, 'text-right')}>
                  {t('common.actions')}
                </th>
              </tr>
            </thead>
            <tbody>
              {query.data.map((area) => (
                <tr key={area.id} className={table.row}>
                  <td className={cn(table.td, 'tabular-nums')}>{format.number(area.sortOrder)}</td>
                  <th scope="row" className={cn(table.td, 'font-medium')}>
                    <Link href={`${base}/${area.id}`} prefetch={false} className="hover:underline">
                      {area.nameEn}
                    </Link>
                  </th>
                  <td className={table.td}>{area.nameBn}</td>
                  <td className={table.td}>
                    <StatusBadge active={area.isActive} />
                  </td>
                  <td className={cn(table.td, 'py-2')}>
                    <div className="flex items-center justify-end gap-1">{actions(area)}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ul className="space-y-2">
          {query.data.map((area) => (
            <li key={area.id} className="rounded-card border border-border bg-surface p-2">
              <Link href={`${base}/${area.id}`} prefetch={false} className="block hover:underline">
                <span className="flex items-start justify-between gap-1.5">
                  <span className="font-medium">{nameOf(area)}</span>
                  <StatusBadge active={area.isActive} />
                </span>
                <span className="mt-1 block text-xs text-fg-muted">
                  {t('areas.sortOrder')}: {format.number(area.sortOrder)}
                </span>
              </Link>
              <div className="mt-1.5 flex items-center justify-end gap-1">{actions(area)}</div>
            </li>
          ))}
        </ul>
      )}

      {editing ? (
        <AreaDialog
          area={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(message) => setNotice(message)}
          slug={slug}
          businessId={businessId}
        />
      ) : null}
    </div>
  );
}
