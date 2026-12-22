'use client';

import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { apiFetch } from '@/core/api/client';
import { dealershipKeys } from '../keys';
import { dateParam } from '../sales/shared';
import { useBusinessDay } from '../sales/shared';

export const businessPath = (slug: string) => `/b/${encodeURIComponent(slug)}`;

/** Every row of a list or statement (`?all=true`), for a printed sheet. */
export function useAllRows<T>(
  slug: string,
  businessId: string,
  entity: string,
  path: string,
  filters: Record<string, string | undefined> = {},
) {
  const query = Object.fromEntries(
    Object.entries(filters).filter((entry): entry is [string, string] => Boolean(entry[1])),
  );
  return useQuery({
    queryKey: dealershipKeys.list(businessId, entity, { print: path, ...query }),
    queryFn: ({ signal }) =>
      apiFetch<T>(`${businessPath(slug)}/${path}`, {
        query: { ...query, all: 'true' },
        signal,
      }),
  });
}

/** The filters the screen's list had in its URL, so the sheet shows the same rows. */
export function useUrlFilters(keys: readonly string[]): Record<string, string | undefined> {
  const params = useSearchParams();
  return Object.fromEntries(
    keys.map((key) => [
      key,
      key === 'from' || key === 'to' ? dateParam(params, key) : (params.get(key) ?? undefined),
    ]),
  );
}

/** "1 Jul 2026 – 30 Jun 2027", "From …", "Up to …" or "All dates". */
export function usePeriodText() {
  const t = useTranslations('dealership.statements');
  const day = useBusinessDay();
  return (from?: string, to?: string) => {
    if (from && to) return `${day(from)} – ${day(to)}`;
    if (from) return t('periodFrom', { date: day(from) });
    if (to) return t('periodTo', { date: day(to) });
    return t('allDates');
  };
}
