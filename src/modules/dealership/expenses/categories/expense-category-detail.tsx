'use client';

import { ArrowUpDown, FolderOpen, Languages, Pencil, Power, SearchX, Tag } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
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
  ItemButton,
  presentItems,
  type DetailField,
} from '@/core/ui/detail-page';
import { StatusPage } from '@/core/ui/status-page';
import { DeactivateDialog } from '../../master-data/shared/deactivate-dialog';
import { ActivePill, useNameOf, useRecordDates } from '../../master-data/shared/display';
import { DetailSkeleton, LoadError, Notice } from '../../master-data/shared/states';
import { useExpenseCategories, useSaveExpenseCategory } from '../api';
import { useExpenseCategoryRequestTarget } from '../correction';
import { ExpenseCategoryDialog } from './expense-category-dialog';

/**
 * One expense type. Types are a small, unpaged list, so this reads the same cached list
 * (`active=all`) instead of a separate request; an unknown id shows "not found".
 */
export function ExpenseCategoryDetail({
  slug,
  businessId,
  id,
}: {
  slug: string;
  businessId: string;
  id: string;
}) {
  const t = useTranslations('dealership.expenses.categories');
  const tc = useTranslations('dealership.common');
  const format = useFormat();
  const nameOf = useNameOf();
  const canManage = useCan('expense.category.manage');
  const query = useExpenseCategories(slug, businessId, 'all', 'newest');
  const save = useSaveExpenseCategory(slug, businessId);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const requestTargetOf = useExpenseCategoryRequestTarget();
  const recordDates = useRecordDates();
  const tn = useTranslations('dealership.nav');
  const home = `/b/${encodeURIComponent(slug)}`;
  const base = `${home}/expenses`;
  const found = query.data?.find((c) => c.id === id);
  const request = useRequestChange(slug, found ? requestTargetOf(found) : null, setNotice);

  if (query.isPending) return <DetailSkeleton lines={4} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  const category = found;
  if (!category) {
    return (
      <StatusPage
        icon={SearchX}
        title={tc('notFoundTitle')}
        description={tc('notFoundDescription')}
        action={
          <Link
            href={`${base}/categories`}
            prefetch={false}
            className="inline-block text-sm font-medium text-fg underline"
          >
            {tc('back')}
          </Link>
        }
      />
    );
  }

  const rows: DetailField[] = [
    { icon: <Tag />, label: tc('nameEn'), value: category.nameEn },
    { icon: <Languages />, label: tc('nameBn'), value: category.nameBn },
    { icon: <ArrowUpDown />, label: t('sortOrder'), value: format.number(category.sortOrder) },
  ];

  const more = presentItems([
    request.item,
    // A reserved kind (salary) cannot be turned off: no dead button for it.
    canManage &&
      !category.isSystem && {
        key: 'status',
        label: category.isActive ? tc('deactivate') : tc('activate'),
        icon: <Power aria-hidden className="size-4" />,
        tone: category.isActive ? ('danger' as const) : undefined,
        onSelect: () => (setNotice(null), setConfirming(true)),
      },
  ]);

  return (
    <DetailPage>
      <Breadcrumbs
        homeHref={home}
        items={[
          { label: tn('expenses'), href: base },
          { label: t('title'), href: `${base}/categories` },
          { label: nameOf(category) },
        ]}
      />
      <DetailHero
        icon={<FolderOpen />}
        title={nameOf(category)}
        subtitle={t('detailTitle')}
        status={<ActivePill active={category.isActive} />}
        primaryAction={
          canManage ? (
            <ItemButton
              item={{
                key: 'edit',
                label: tc('edit'),
                icon: <Pencil aria-hidden className="size-4" />,
                onSelect: () => (setNotice(null), setEditing(true)),
              }}
            />
          ) : null
        }
        moreItems={more}
      />
      <Notice>{notice}</Notice>
      <DetailSections>
        <DetailSection icon={<FolderOpen />} title={tc('sections.info')} rows={rows} />
      </DetailSections>
      <DetailMeta items={recordDates(category)} />
      {request.dialog}
      {editing ? (
        <ExpenseCategoryDialog
          category={category}
          onClose={() => setEditing(false)}
          onSaved={setNotice}
          slug={slug}
          businessId={businessId}
        />
      ) : null}
      <DeactivateDialog
        open={confirming}
        name={nameOf(category)}
        currentlyActive={category.isActive}
        onCancel={() => setConfirming(false)}
        onConfirm={async (reason) => {
          await save.mutateAsync({
            id: category.id,
            body: { isActive: !category.isActive, reason },
          });
          setConfirming(false);
          setNotice(tc('statusChanged'));
        }}
      />
    </DetailPage>
  );
}
