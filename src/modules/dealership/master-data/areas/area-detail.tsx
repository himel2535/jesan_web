'use client';

import { ArrowUpDown, Languages, MapPin, Pencil, Power, SearchX, Tag, Users } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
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
import { useAreas, useSaveArea } from '../api';
import { DeactivateDialog } from '../shared/deactivate-dialog';
import { ActivePill, useNameOf, useRecordDates } from '../shared/display';
import { DetailSkeleton, LoadError, Notice } from '../shared/states';
import { AreaDialog } from './area-dialog';

/**
 * One area. Areas are a small, unpaged list, so this reads the same cached list (`active=all`)
 * instead of a separate request; an unknown id shows "not found". No change-request flow: without
 * `customer.deactivate`, the deactivate action is simply absent.
 */
export function AreaDetail({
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
  const canManage = useCan('customer.manage');
  const canDeactivate = useCan('customer.deactivate');
  const query = useAreas(slug, businessId, 'all', 'newest');
  const save = useSaveArea(slug, businessId);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const recordDates = useRecordDates();
  const home = `/b/${encodeURIComponent(slug)}`;
  const base = `${home}/customers`;
  const area = query.data?.find((a) => a.id === id);

  if (query.isPending) return <DetailSkeleton lines={4} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  if (!area) {
    return (
      <StatusPage
        icon={SearchX}
        title={t('common.notFoundTitle')}
        description={t('common.notFoundDescription')}
        action={
          <Link
            href={`${base}/areas`}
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
    { icon: <Tag />, label: t('common.nameEn'), value: area.nameEn },
    { icon: <Languages />, label: t('common.nameBn'), value: area.nameBn },
    {
      icon: <ArrowUpDown />,
      label: t('areas.sortOrder'),
      value: format.number(area.sortOrder),
    },
  ];

  const more = presentItems([
    canDeactivate && {
      key: 'status',
      label: area.isActive ? t('common.deactivate') : t('common.activate'),
      icon: <Power aria-hidden className="size-4" />,
      tone: area.isActive ? ('danger' as const) : undefined,
      onSelect: () => (setNotice(null), setConfirming(true)),
    },
  ]);

  return (
    <DetailPage>
      <Breadcrumbs
        homeHref={home}
        items={[
          { label: t('nav.customers'), href: base },
          { label: t('areas.title'), href: `${base}/areas` },
          { label: nameOf(area) },
        ]}
      />
      <DetailHero
        icon={<MapPin />}
        title={nameOf(area)}
        subtitle={t('areas.detailTitle')}
        status={<ActivePill active={area.isActive} />}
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
          icon={<MapPin />}
          title={t('common.sections.info')}
          rows={rows}
          action={
            <Link
              href={`${base}?areaId=${encodeURIComponent(area.id)}`}
              prefetch={false}
              className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-[var(--dash-primary)] hover:underline"
            >
              <Users aria-hidden className="size-4" />
              {t('areas.customersInArea')}
            </Link>
          }
        />
      </DetailSections>
      <DetailMeta items={recordDates(area)} />
      {editing ? (
        <AreaDialog
          area={area}
          onClose={() => setEditing(false)}
          onSaved={(message) => setNotice(message)}
          slug={slug}
          businessId={businessId}
        />
      ) : null}
      <DeactivateDialog
        open={confirming}
        name={nameOf(area)}
        currentlyActive={area.isActive}
        onCancel={() => setConfirming(false)}
        onConfirm={async (reason) => {
          await save.mutateAsync({ id: area.id, body: { isActive: !area.isActive, reason } });
          setConfirming(false);
          setNotice(t('common.statusChanged'));
        }}
      />
    </DetailPage>
  );
}
