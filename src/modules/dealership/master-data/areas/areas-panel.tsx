'use client';

import { MapPin } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useCan } from '@/core/auth/can';
import { useFormat } from '@/core/i18n/use-format';
import { EmptyState } from '@/core/ui/empty-state';
import { cn } from '@/core/ui/cn';
import { FilterSelect } from '@/core/ui/filter-bar';
import { CardList, MobileCard } from '@/core/ui/mobile-card';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { FilterBar, table } from '@/core/ui/list';
import { useAreas, useSaveArea } from '../api';
import { ActiveBadge, StatusBadge, useNameOf } from '../shared/display';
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

  const actions = (area: Area, variant?: 'link') => (
    <>
      <DetailsLink href={`${base}/${area.id}`} name={nameOf(area)} variant={variant} />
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
        search={
          <p className="hidden min-w-0 self-center text-sm text-fg-muted md:block">
            {t('areas.intro')}
          </p>
        }
        create={
          canManage
            ? { label: t('areas.new'), onClick: () => (setNotice(null), setEditing('new')) }
            : null
        }
        onClearAll={() => setActive('all')}
      >
        <FilterSelect
          label={t('common.statusFilter')}
          value={active}
          defaultValue="all"
          onChange={(value) => setActive(value as ActiveFilter)}
        >
          <option value="all">{t('common.all')}</option>
          <option value="true">{t('common.active')}</option>
          <option value="false">{t('common.inactive')}</option>
        </FilterSelect>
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
        <CardList>
          {query.data.map((area) => (
            <MobileCard
              key={area.id}
              href={`${base}/${area.id}`}
              title={nameOf(area)}
              meta={`${t('areas.sortOrder')}: ${format.number(area.sortOrder)}`}
              badge={<ActiveBadge active={area.isActive} />}
              actions={actions(area, 'link')}
            />
          ))}
        </CardList>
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
