'use client';

import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { SearchSelect } from '@/core/ui/search-select';
import { useInfiniteProducts } from '../master-data/api';
import { useNameOf } from '../master-data/shared/display';
import type { Product } from '../master-data/types';

/**
 * The first list `ProductPicker` asks for, started by the page above it (see
 * `useWarmCustomerPicker`): one wave instead of two. Only active products, as the picker does.
 */
export function useWarmProductPicker(slug: string, businessId: string) {
  useInfiniteProducts(slug, businessId, { active: 'true' });
}

/**
 * Pick an active product from a dropdown: searches name or code on the server (300 ms debounce)
 * and loads ten more each time the list is scrolled to its end. Each product shows its category
 * under its name. Products already chosen are shown but disabled.
 */
export function ProductPicker({
  slug,
  businessId,
  label,
  excludeIds = [],
  onPick,
}: {
  slug: string;
  businessId: string;
  label: string;
  excludeIds?: readonly string[];
  onPick: (product: Product) => void;
}) {
  const t = useTranslations('dealership.purchases.form');
  const nameOf = useNameOf();
  const [search, setSearch] = useState('');
  const query = useInfiniteProducts(slug, businessId, {
    search: search || undefined,
    active: 'true',
  });
  const items = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);

  return (
    <SearchSelect
      label={label}
      hint={t('searchHint')}
      placeholder={t('chooseProduct')}
      searchPlaceholder={t('searchProducts')}
      items={items}
      getKey={(p) => p.id}
      isDisabled={(p) => excludeIds.includes(p.id)}
      onSelect={onPick}
      onSearch={setSearch}
      isLoading={query.isPending}
      hasMore={Boolean(query.hasNextPage)}
      isLoadingMore={query.isFetchingNextPage}
      onLoadMore={() => void query.fetchNextPage()}
      emptyText={t('noProducts')}
      loadingText={t('loading')}
      renderItem={(p) => (
        <span className="flex w-full items-center justify-between gap-1.5">
          <span className="min-w-0">
            <span className="font-mono text-xs text-fg-muted">{p.code}</span>{' '}
            <span className="font-medium">{nameOf(p)}</span>
            <span className="block text-xs text-fg-muted">{nameOf(p.category)}</span>
          </span>
          {excludeIds.includes(p.id) ? (
            <span className="text-xs">{t('alreadyAdded')}</span>
          ) : (
            <Plus aria-hidden className="size-4 shrink-0" />
          )}
        </span>
      )}
    />
  );
}
