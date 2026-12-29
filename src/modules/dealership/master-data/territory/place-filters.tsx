'use client';

import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { localizedName } from '@/core/auth/types';
import { useCan } from '@/core/auth/can';
import { inputClass } from '@/core/ui/text-field';
import { useAreas, useTerritoryTree } from '../api';
import type { ListParams, TerritoryLevel, TreeNode } from '../types';
import { areasUnder, marketsOf, routesOf, territoriesOf, zonesOf } from './tree';

/** The value of the area select that asks for customers with no area (`hasArea=false`). */
const NO_AREA = '__none__';

/**
 * The customer list's place filters (URL ?zone=&territory=&area=&route=&market=, or
 * ?hasArea=false). With `territory.view` the whole chain, each narrowed by the level above;
 * without it only the area list as before. Choosing a level clears the levels below; the API
 * does the real filtering (a zone or territory covers its areas).
 */
export function PlaceFilters({
  slug,
  businessId,
  params,
  setParams,
}: {
  slug: string;
  businessId: string;
  params: ListParams;
  setParams: (changes: Record<string, string | undefined>) => void;
}) {
  const t = useTranslations('dealership');
  const locale = useLocale();
  const canSeeTree = useCan('territory.view');
  const tree = useTerritoryTree(slug, businessId, 'all', canSeeTree);
  const areas = useAreas(slug, businessId, 'all', 'name', !canSeeTree);
  const data = tree.data;

  const select = (
    level: TerritoryLevel,
    value: string | undefined,
    options: TreeNode[] | { id: string; nameEn: string; nameBn: string }[],
    onChange: (value: string) => void,
    extra?: ReactNode,
  ) => (
    <div>
      <label htmlFor={`customer-${level}-filter`} className="mb-1.5 block text-sm font-medium">
        {t('territory.level', { level })}
      </label>
      <select
        id={`customer-${level}-filter`}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
      >
        <option value="">{t('territory.all', { level })}</option>
        {extra}
        {options.map((node) => (
          <option key={node.id} value={node.id}>
            {localizedName(node, locale)}
          </option>
        ))}
      </select>
    </div>
  );

  const areaValue = params.hasArea === 'false' ? NO_AREA : params.areaId;
  const onArea = (value: string) =>
    setParams({
      area: value && value !== NO_AREA ? value : undefined,
      hasArea: value === NO_AREA ? 'false' : undefined,
      route: undefined,
      market: undefined,
    });
  const noAreaOption = <option value={NO_AREA}>{t('territory.noArea')}</option>;

  if (!canSeeTree) {
    return select('area', areaValue, areas.data ?? [], onArea, noAreaOption);
  }
  if (!data) return select('area', areaValue, [], onArea, noAreaOption);

  return (
    <>
      {data.zones.length > 0
        ? select('zone', params.zoneId, zonesOf(data), (value) =>
            setParams({
              zone: value || undefined,
              territory: undefined,
              area: undefined,
              route: undefined,
              market: undefined,
            }),
          )
        : null}
      {data.territories.length > 0
        ? select(
            'territory',
            params.territoryId,
            params.zoneId ? territoriesOf(data, params.zoneId) : data.territories,
            (value) =>
              setParams({
                territory: value || undefined,
                area: undefined,
                route: undefined,
                market: undefined,
              }),
          )
        : null}
      {select(
        'area',
        areaValue,
        areasUnder(data, { zoneId: params.zoneId, territoryId: params.territoryId }),
        onArea,
        noAreaOption,
      )}
      {params.areaId && routesOf(data, params.areaId).length > 0
        ? select('route', params.routeId, routesOf(data, params.areaId), (value) =>
            setParams({ route: value || undefined, market: undefined }),
          )
        : null}
      {params.routeId && marketsOf(data, params.routeId).length > 0
        ? select('market', params.marketId, marketsOf(data, params.routeId), (value) =>
            setParams({ market: value || undefined }),
          )
        : null}
    </>
  );
}
