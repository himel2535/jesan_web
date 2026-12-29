'use client';

import { MapPin, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCan } from '@/core/auth/can';
import type { DetailField } from '@/core/ui/detail-page';
import { Field, describedBy, inputClass } from '@/core/ui/text-field';
import { useSalesmen, useTerritoryTree } from '../master-data/api';
import { useNameOf } from '../master-data/shared/display';
import type { NamedRef, PlaceRef, SalePlace } from './types';

/**
 * The salesman (SR) an order, delivery or collection counts for, and the area and territory it was
 * made in (territory phase 3). The API sets them when the record is made and never changes them;
 * an older API sends none of the three, and then nothing here shows.
 */

/** Salesman and place filters of a sales list, in the URL as `?srId=&territoryId=&areaId=`. */
export interface SalePlaceFilters {
  srId?: string;
  territoryId?: string;
  areaId?: string;
}

export function salePlaceFilters(params: URLSearchParams): SalePlaceFilters {
  return {
    srId: params.get('srId') || undefined,
    territoryId: params.get('territoryId') || undefined,
    areaId: params.get('areaId') || undefined,
  };
}

/** The URL changes that clear them. */
export const NO_SALE_PLACE = { srId: undefined, territoryId: undefined, areaId: undefined };

/**
 * A salesman select (only for those who put salesmen in charge: the list of salesmen is theirs)
 * and one "Territory or area" select over the tree (only with `territory.view`).
 */
export function SalePlaceFilterFields({
  slug,
  businessId,
  idPrefix,
  value,
  onChange,
}: {
  slug: string;
  businessId: string;
  idPrefix: string;
  value: SalePlaceFilters;
  onChange: (changes: Record<string, string | undefined>) => void;
}) {
  const t = useTranslations('dealership');
  const nameOf = useNameOf();
  const canFilterSr = useCan('sr.assign');
  const canSeeTree = useCan('territory.view');
  const salesmen = useSalesmen(slug, businessId, canFilterSr);
  const tree = useTerritoryTree(slug, businessId, 'all', canSeeTree);
  const placeValue = value.areaId
    ? `a:${value.areaId}`
    : value.territoryId
      ? `t:${value.territoryId}`
      : '';
  const territories = tree.data?.territories ?? [];
  const areas = tree.data?.areas ?? [];
  const loose = areas.filter((a) => !a.territoryId);
  const label = (htmlFor: string, text: string) => (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-fg">
      {text}
    </label>
  );

  return (
    <>
      {canFilterSr ? (
        <div>
          {label(`${idPrefix}-sr`, t('sr.salesman'))}
          <select
            id={`${idPrefix}-sr`}
            value={value.srId ?? ''}
            onChange={(e) => onChange({ srId: e.target.value || undefined })}
            className={inputClass}
          >
            <option value="">{t('sr.allSalesmen')}</option>
            {(salesmen.data ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      {canSeeTree && (territories.length > 0 || areas.length > 0) ? (
        <div>
          {label(`${idPrefix}-place`, t('sales.place.filter'))}
          <select
            id={`${idPrefix}-place`}
            value={placeValue}
            onChange={(e) => {
              const [kind, id] = e.target.value.split(':');
              onChange({
                territoryId: kind === 't' ? id : undefined,
                areaId: kind === 'a' ? id : undefined,
              });
            }}
            className={inputClass}
          >
            <option value="">{t('sales.place.all')}</option>
            {territories.map((territory) => (
              <optgroup key={territory.id} label={nameOf(territory)}>
                <option value={`t:${territory.id}`}>
                  {t('sales.place.wholeTerritory', { name: nameOf(territory) })}
                </option>
                {areas
                  .filter((a) => a.territoryId === territory.id)
                  .map((a) => (
                    <option key={a.id} value={`a:${a.id}`}>
                      {nameOf(a)}
                    </option>
                  ))}
              </optgroup>
            ))}
            {loose.length ? (
              <optgroup label={t('sales.place.noTerritory')}>
                {loose.map((a) => (
                  <option key={a.id} value={`a:${a.id}`}>
                    {nameOf(a)}
                  </option>
                ))}
              </optgroup>
            ) : null}
          </select>
        </div>
      ) : null}
    </>
  );
}

/** Whether a page of records came with the salesman (an older API sends no `sr`). */
export function hasSr(items: SalePlace[]) {
  return items.some((row) => row.sr !== undefined);
}

/** The salesman's name, or "No SR". */
export function SrName({ sr }: { sr: NamedRef | null | undefined }) {
  const t = useTranslations('dealership.sr');
  return sr ? <>{sr.name}</> : <span className="text-fg-muted">{t('none')}</span>;
}

/** "Area · Territory", or "—". */
export function usePlaceText() {
  const nameOf = useNameOf();
  return (record: SalePlace) => {
    const parts = [record.area, record.territory]
      .filter((p): p is PlaceRef => Boolean(p))
      .map((p) => nameOf(p));
    return parts.length ? parts.join(' · ') : '—';
  };
}

/** The detail page's salesman and place rows; none for an older API. */
export function useSalePlaceRows() {
  const t = useTranslations('dealership');
  const placeText = usePlaceText();
  return (record: SalePlace): DetailField[] =>
    record.sr === undefined
      ? []
      : [
          {
            icon: <UserRound />,
            label: t('sr.salesman'),
            value: <SrName sr={record.sr} />,
          },
          { icon: <MapPin />, label: t('sales.place.label'), value: placeText(record) },
        ];
}

/**
 * The form's salesman select, for those who put salesmen in charge (`sr.assign`): empty means the
 * API's own choice (the area's salesman, or the order's for a collection). A salesman's own work is
 * always theirs, so they never see it.
 */
export function SrField({
  slug,
  businessId,
  id,
  value,
  onChange,
  error,
  hint,
}: {
  slug: string;
  businessId: string;
  id: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint: string;
}) {
  const t = useTranslations('dealership');
  const canChoose = useCan('sr.assign');
  const salesmen = useSalesmen(slug, businessId, canChoose);
  if (!canChoose) return null;
  return (
    <Field id={id} label={t('sr.salesman')} hint={hint} error={error}>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy(id, { hint: true, error: Boolean(error) })}
        className={inputClass}
      >
        <option value="">{t('sales.place.srAuto')}</option>
        {(salesmen.data ?? []).map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
    </Field>
  );
}
