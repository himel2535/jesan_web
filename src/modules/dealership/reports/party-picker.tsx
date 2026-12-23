'use client';

import { ChevronRight, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useState } from 'react';
import { useFormat } from '@/core/i18n/use-format';
import { absoluteMoney, compareMoney, isNegativeMoney } from '@/core/lib/money';
import { cn } from '@/core/ui/cn';
import { Modal } from '@/core/ui/modal';
import { ListSkeleton } from '@/core/ui/skeleton';
import { inputClass } from '@/core/ui/text-field';
import { useInfiniteCustomers, useInfiniteSuppliers } from '../master-data/api';
import { useNameOf } from '../master-data/shared/display';
import { LoadError } from '../master-data/shared/states';
import type { PartyKind } from './party-data';

/** "৳1,200 due" in red, an advance in green, or "settled". */
function DueText({ value }: { value: string | undefined }) {
  const t = useTranslations('dealership.reports.statements');
  const format = useFormat();
  if (value === undefined) return null;
  const advance = isNegativeMoney(value);
  const zero = compareMoney(value, '0') === 0;
  return (
    <span className="text-right">
      <span
        className={cn(
          'block text-sm font-semibold tabular-nums',
          zero ? 'text-fg-muted' : advance ? 'text-success' : 'text-danger',
        )}
      >
        {format.money(advance ? absoluteMoney(value) : value)}
      </span>
      <span className="block text-xs text-fg-muted">
        {zero ? t('settled') : advance ? t('advance') : t('due')}
      </span>
    </span>
  );
}

interface Props {
  slug: string;
  businessId: string;
  search: string;
  selected: string | undefined;
  onPick: (id: string) => void;
}

/** The searchable list of customers or suppliers, in a dialog; picking one closes it. */
export function PartyPicker({
  slug,
  businessId,
  kind,
  selected,
  onPick,
  onClose,
}: {
  slug: string;
  businessId: string;
  kind: PartyKind;
  selected: string | undefined;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const t = useTranslations('dealership.reports.statements');
  const searchId = useId();
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);
  const rows = { slug, businessId, search, selected, onPick };

  return (
    <Modal open onClose={onClose} title={t(`choose.${kind}`)}>
      <label htmlFor={searchId} className="mb-1.5 block text-sm font-medium text-fg">
        {t(`search.${kind}`)}
      </label>
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
        />
        <input
          id={searchId}
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('searchPlaceholder')}
          className={cn(inputClass, 'w-full pl-9')}
        />
      </div>
      <div className="mt-1.5 max-h-[55vh] overflow-y-auto rounded-lg border border-border bg-surface">
        {kind === 'customer' ? <CustomerRows {...rows} /> : <SupplierRows {...rows} />}
      </div>
    </Modal>
  );
}

function CustomerRows({ slug, businessId, search, ...rest }: Props) {
  const nameOf = useNameOf();
  const query = useInfiniteCustomers(slug, businessId, {
    search: search || undefined,
    active: 'all',
  });
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <Rows
      query={query}
      items={items.map((c) => ({
        id: c.id,
        name: nameOf(c),
        code: c.code,
        phone: c.phone,
        due: c.currentBalance,
        active: c.isActive,
      }))}
      {...rest}
    />
  );
}

function SupplierRows({ slug, businessId, search, ...rest }: Props) {
  const nameOf = useNameOf();
  const query = useInfiniteSuppliers(slug, businessId, {
    search: search || undefined,
    active: 'all',
  });
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <Rows
      query={query}
      items={items.map((s) => ({
        id: s.id,
        name: nameOf(s),
        code: s.code,
        phone: s.phone,
        due: s.currentBalance,
        active: s.isActive,
      }))}
      {...rest}
    />
  );
}

function Rows({
  query,
  items,
  selected,
  onPick,
}: {
  query: {
    isPending: boolean;
    isError: boolean;
    error: unknown;
    refetch: () => unknown;
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    fetchNextPage: () => unknown;
  };
  items: {
    id: string;
    name: string;
    code: string;
    phone: string | null;
    due: string | undefined;
    active: boolean;
  }[];
  selected: string | undefined;
  onPick: (id: string) => void;
}) {
  const t = useTranslations('dealership.reports.statements');
  if (query.isPending) return <ListSkeleton />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  if (items.length === 0) return <p className="p-4 text-sm text-fg-muted">{t('noResult')}</p>;
  return (
    <ul className="divide-y divide-border">
      {items.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            aria-current={item.id === selected ? 'true' : undefined}
            onClick={() => onPick(item.id)}
            className={cn(
              'flex w-full items-center gap-2 px-3 py-2.5 text-left hover:bg-surface-muted',
              item.id === selected && 'bg-surface-muted',
            )}
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-fg">{item.name}</span>
              <span className="block truncate text-xs text-fg-muted">
                {item.code}
                {item.phone ? ` · ${item.phone}` : ''}
                {item.active ? '' : ` · ${t('inactive')}`}
              </span>
            </span>
            <DueText value={item.due} />
            <ChevronRight aria-hidden className="size-4 shrink-0 text-fg-muted" />
          </button>
        </li>
      ))}
      {query.hasNextPage ? (
        <li className="p-2 text-center">
          <button
            type="button"
            disabled={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
            className="min-h-10 rounded-lg px-4 text-sm font-medium text-fg underline disabled:opacity-60"
          >
            {t('more')}
          </button>
        </li>
      ) : null}
    </ul>
  );
}
