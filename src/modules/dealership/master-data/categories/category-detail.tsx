'use client';

import { ArrowUpDown, Languages, Package, Pencil, Power, SearchX, Tag, Tags } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useCan } from '@/core/auth/can';
import { useFormat } from '@/core/i18n/use-format';
import { useRequestChange } from '@/core/approvals/request-dialog';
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
import { useCategories, useSaveCategory } from '../api';
import { useCategoryRequestTarget } from '../shared/correction';
import { DeactivateDialog } from '../shared/deactivate-dialog';
import { ActivePill, useNameOf, useRecordDates } from '../shared/display';
import { DetailSkeleton, LoadError, Notice } from '../shared/states';
import { CategoryDialog } from './category-dialog';

/**
 * One category. Categories are a small, unpaged list, so this reads the same cached list
 * (`active=all`) instead of a separate request; an unknown id shows "not found".
 */
export function CategoryDetail({
  slug,
  businessId,
  id,
}: {
  slug: string;
  businessId: string;
  id: string;
}) {
  const t = useTranslations('dealership');
  const format = useFormat();
  const nameOf = useNameOf();
  const canManage = useCan('product.manage');
  const canDeactivate = useCan('product.deactivate');
  const query = useCategories(slug, businessId, 'all', 'newest');
  const save = useSaveCategory(slug, businessId);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const requestTargetOf = useCategoryRequestTarget();
  const recordDates = useRecordDates();
  const home = `/b/${encodeURIComponent(slug)}`;
  const base = `${home}/products`;
  const found = query.data?.find((c) => c.id === id);
  const request = useRequestChange(slug, found ? requestTargetOf(found) : null, setNotice);

  if (query.isPending) return <DetailSkeleton lines={4} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  const category = found;
  if (!category) {
    return (
      <StatusPage
        icon={SearchX}
        title={t('common.notFoundTitle')}
        description={t('common.notFoundDescription')}
        action={
          <Link
            href={`${base}/categories`}
            prefetch={false}
            className="inline-block text-sm font-medium text-fg underline"
          >
            {t('common.back')}
          </Link>
        }
      />
    );
  }

  const rows: DetailField[] = [
    { icon: <Tag />, label: t('common.nameEn'), value: category.nameEn },
    { icon: <Languages />, label: t('common.nameBn'), value: category.nameBn },
    {
      icon: <ArrowUpDown />,
      label: t('categories.sortOrder'),
      value: format.number(category.sortOrder),
    },
  ];

  const more = presentItems([
    request.item,
    canDeactivate && {
      key: 'status',
      label: category.isActive ? t('common.deactivate') : t('common.activate'),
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
          { label: t('nav.products'), href: base },
          { label: t('categories.title'), href: `${base}/categories` },
          { label: nameOf(category) },
        ]}
      />
      <DetailHero
        icon={<Tags />}
        title={nameOf(category)}
        subtitle={t('categories.detailTitle')}
        status={<ActivePill active={category.isActive} />}
        primaryAction={
          canManage ? (
            <ItemButton
              item={{
                key: 'edit',
                label: t('common.edit'),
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
        <DetailSection
          icon={<Tags />}
          title={t('common.sections.info')}
          rows={rows}
          action={
            <Link
              href={`${base}?category=${encodeURIComponent(category.id)}`}
              prefetch={false}
              className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-[var(--dash-primary)] hover:underline"
            >
              <Package aria-hidden className="size-4" />
              {t('categories.productsInCategory')}
            </Link>
          }
        />
      </DetailSections>
      <DetailMeta items={recordDates(category)} />
      {request.dialog}
      {editing ? (
        <CategoryDialog
          category={category}
          onClose={() => setEditing(false)}
          onSaved={(message) => setNotice(message)}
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
          setNotice(t('common.statusChanged'));
        }}
      />
    </DetailPage>
  );
}
