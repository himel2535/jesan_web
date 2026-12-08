'use client';

import {
  Boxes,
  CalendarClock,
  Languages,
  Package,
  Pencil,
  Power,
  Ruler,
  Tag,
  Tags,
} from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useRequestChange } from '@/core/approvals/request-dialog';
import { useCan } from '@/core/auth/can';
import { localizedName } from '@/core/auth/types';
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
import { useProductStock } from '../../stock/api';
import { useProduct, useSaveProduct, useUnits } from '../api';
import { useProductRequestTarget } from '../shared/correction';
import { DeactivateDialog } from '../shared/deactivate-dialog';
import { ActivePill, Money, useNameOf, useRecordDates } from '../shared/display';
import { DetailSkeleton, LoadError, Notice } from '../shared/states';
import type { Product } from '../types';

export function ProductDetail({
  slug,
  businessId,
  id,
}: {
  slug: string;
  businessId: string;
  id: string;
}) {
  const query = useProduct(slug, businessId, id);
  if (query.isPending) return <DetailSkeleton lines={4} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  return <ProductView slug={slug} businessId={businessId} product={query.data} />;
}

function ProductView({
  slug,
  businessId,
  product: p,
}: {
  slug: string;
  businessId: string;
  product: Product;
}) {
  const t = useTranslations('dealership');
  const locale = useLocale();
  const format = useFormat();
  const nameOf = useNameOf();
  const recordDates = useRecordDates();
  const saved = useSearchParams().get('saved');
  const canManage = useCan('product.manage');
  const canDeactivate = useCan('product.deactivate');
  const canSeeCost = useCan('product.cost.view');
  const canSeeStock = useCan('stock.view');
  const units = useUnits(slug, businessId);
  const stock = useProductStock(slug, businessId, p.id);
  const save = useSaveProduct(slug, businessId);
  const requestTarget = useProductRequestTarget(p);
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState<string | null>(
    saved === 'created' ? t('common.created') : saved === 'updated' ? t('common.saved') : null,
  );
  const request = useRequestChange(slug, requestTarget, setNotice);
  const home = `/b/${encodeURIComponent(slug)}`;
  const base = `${home}/products`;
  const unit = units.data?.items.find((u) => u.key === p.unitKey);
  const unitName = unit ? localizedName(unit, locale) : p.unitKey;
  // Only with product.cost.view AND when the API sent it; read-only, set by purchases.
  const showCost = canSeeCost && 'lastPurchasePrice' in p;

  const info: DetailField[] = [
    { icon: <Tag />, label: t('common.nameEn'), value: p.nameEn },
    { icon: <Languages />, label: t('common.nameBn'), value: p.nameBn },
    { icon: <Tags />, label: t('products.category'), value: nameOf(p.category) },
    { icon: <Ruler />, label: t('products.unit'), value: unitName },
    ...(showCost && p.lastPurchasePrice && p.lastPurchasedAt
      ? [
          {
            icon: <CalendarClock />,
            label: t('products.lastPurchasedAt'),
            value: format.date(p.lastPurchasedAt),
          },
        ]
      : []),
  ];

  const more = presentItems([
    request.item,
    canDeactivate && {
      key: 'status',
      label: p.isActive ? t('common.deactivate') : t('common.activate'),
      icon: <Power aria-hidden className="size-4" />,
      tone: p.isActive ? ('danger' as const) : undefined,
      onSelect: () => (setNotice(null), setConfirming(true)),
    },
  ]);

  return (
    <DetailPage>
      <Breadcrumbs
        homeHref={home}
        items={[{ label: t('nav.products'), href: base }, { label: nameOf(p) }]}
      />
      <DetailHero
        icon={<Package />}
        title={nameOf(p)}
        subtitle={
          <>
            {t('common.code')}: <span className="font-mono">{p.code}</span>
          </>
        }
        status={<ActivePill active={p.isActive} />}
        primaryAction={
          canManage ? (
            <ItemButton
              item={{
                key: 'edit',
                label: t('common.edit'),
                href: `${base}/${p.id}/edit`,
                icon: <Pencil aria-hidden className="size-4" />,
              }}
            />
          ) : null
        }
        moreItems={more}
      />
      <Notice>{notice}</Notice>
      <DetailStats>
        {/* Current stock (stock.view) from the first stock-history page, linking to the history. */}
        {canSeeStock && stock.data ? (
          <DetailStat
            emphasis
            icon={<Boxes />}
            label={t('products.currentStock')}
            value={format.quantity(stock.data.product.currentStock)}
            note={unitName}
            href={`${home}/stock/${p.id}`}
            linkLabel={t('products.stockHistory')}
          />
        ) : null}
        {showCost ? (
          <DetailStat
            icon={<Tag />}
            hue="green"
            label={t('products.lastPurchasePrice')}
            value={
              p.lastPurchasePrice ? (
                <Money value={p.lastPurchasePrice} className="font-semibold" />
              ) : (
                <span className="text-base text-[var(--dash-fg-muted)]">
                  {t('products.neverPurchased')}
                </span>
              )
            }
          />
        ) : null}
      </DetailStats>
      <DetailSections>
        <DetailSection icon={<Package />} title={t('common.sections.productInfo')} rows={info} />
      </DetailSections>
      <DetailMeta items={recordDates(p)} />
      {request.dialog}
      <DeactivateDialog
        open={confirming}
        name={nameOf(p)}
        currentlyActive={p.isActive}
        onCancel={() => setConfirming(false)}
        onConfirm={async (reason) => {
          await save.mutateAsync({ id: p.id, body: { isActive: !p.isActive, reason } });
          setConfirming(false);
          setNotice(t('common.statusChanged'));
        }}
      />
    </DetailPage>
  );
}
