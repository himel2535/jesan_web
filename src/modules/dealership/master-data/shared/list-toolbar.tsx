'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FilterBar, FilterSelect, SearchField, type CreateAction } from '@/core/ui/filter-bar';
import { LIMITS, type ActiveFilter } from '../types';
import { useListParams, useSetListParams } from './list-params';

export const SEARCH_DEBOUNCE_MS = 300;

/**
 * The master-data lists' toolbar: the search box (debounced 300 ms, proposal §9.5), the page's own
 * filters and the active/inactive filter, laid out by the core `FilterBar` (one line on desktop; a
 * sheet, chips and a floating "New" on phones). Everything is written to the URL; the list reads
 * it from there.
 */
export function ListToolbar({
  searchPlaceholder,
  children,
  action,
  create,
  clearKeys = [],
}: {
  /** Leave out when the API has no `search` for this list (e.g. suppliers). */
  searchPlaceholder?: string;
  /** The page's own filters (`FilterSelect`s). */
  children?: ReactNode;
  action?: ReactNode;
  create?: CreateAction | null;
  /** URL params of the page's own filters, cleared by "Clear all" with the status filter. */
  clearKeys?: string[];
}) {
  const t = useTranslations('dealership.common');
  const { search, active } = useListParams();
  const setParams = useSetListParams();
  const [text, setText] = useState(search ?? '');
  const lastSent = useRef(search ?? '');

  // Follow outside changes (back button, "clear filters").
  useEffect(() => {
    if ((search ?? '') !== lastSent.current) {
      lastSent.current = search ?? '';
      setText(search ?? '');
    }
  }, [search]);

  useEffect(() => {
    const value = text.trim();
    if (value === lastSent.current) return;
    const timer = setTimeout(() => {
      lastSent.current = value;
      setParams({ search: value || undefined });
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text, setParams]);

  return (
    <div role="search">
      <FilterBar
        search={
          searchPlaceholder !== undefined ? (
            <SearchField
              label={t('searchLabel')}
              value={text}
              maxLength={LIMITS.search}
              placeholder={searchPlaceholder}
              onChange={(e) => setText(e.target.value)}
            />
          ) : undefined
        }
        action={action}
        create={create}
        onClearAll={() =>
          setParams({
            active: undefined,
            ...Object.fromEntries(clearKeys.map((key) => [key, undefined])),
          })
        }
      >
        {children}
        <FilterSelect
          label={t('statusFilter')}
          value={active}
          defaultValue="true"
          onChange={(value) =>
            setParams({ active: value === 'true' ? undefined : (value as ActiveFilter) })
          }
        >
          <option value="true">{t('active')}</option>
          <option value="false">{t('inactive')}</option>
          <option value="all">{t('all')}</option>
        </FilterSelect>
      </FilterBar>
    </div>
  );
}
