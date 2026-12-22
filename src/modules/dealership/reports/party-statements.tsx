'use client';

import { FileText } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { useCan } from '@/core/auth/can';
import { localizedName } from '@/core/auth/types';
import { SearchSelect } from '@/core/ui/search-select';
import { inputClass } from '@/core/ui/text-field';
import { useSuppliers } from '../master-data/api';
import { CustomerPicker } from '../sales/shared';
import { PrintLink } from '../sales/print/shared';
import { ReportPage, ReportSection } from './ui/report-ui';

interface Picked {
  id: string;
  name: string;
}

interface Props {
  slug: string;
  businessId: string;
}

/** A customer's or a supplier's report: pick the name and the dates, then print. */
export function PartyStatements({ slug, businessId }: Props) {
  const t = useTranslations('dealership.reports.statements');
  const locale = useLocale();
  const id = useId();
  const canCustomer = useCan('customer.due.view');
  const canSupplier = useCan('supplier.due.view');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [customer, setCustomer] = useState<Picked | null>(null);
  const [supplier, setSupplier] = useState<Picked | null>(null);
  const range = new URLSearchParams();
  if (from) range.set('from', from);
  if (to) range.set('to', to);
  const qs = range.size ? `?${range.toString()}` : '';
  const base = `/b/${encodeURIComponent(slug)}`;

  const dateInput = (key: string, label: string, value: string, set: (v: string) => void) => (
    <div>
      <label htmlFor={`${id}-${key}`} className="mb-1.5 block text-sm font-medium text-fg">
        {label}
      </label>
      <input
        id={`${id}-${key}`}
        type="date"
        value={value}
        onChange={(e) => set(e.target.value)}
        className={inputClass}
      />
    </div>
  );
  const chosen = (path: string, party: Picked | null) =>
    party ? (
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-medium">{party.name}</span>
        <PrintLink
          href={`${base}/${path}/${party.id}/ledger/print${qs}`}
          label={t('print')}
          ariaLabel={t('printFor', { name: party.name })}
        />
        <Link href={`${base}/${path}/${party.id}/ledger`} prefetch={false} className="underline">
          {t('open')}
        </Link>
      </div>
    ) : null;

  return (
    <ReportPage icon={FileText} hue="blue" title={t('title')} subtitle={t('subtitle')}>
      <div className="flex flex-wrap items-end gap-3">
        {dateInput('from', t('from'), from, setFrom)}
        {dateInput('to', t('to'), to, setTo)}
      </div>
      {canCustomer ? (
        <ReportSection title={t('customer')}>
          <div className="max-w-xl space-y-3">
            <CustomerPicker
              slug={slug}
              businessId={businessId}
              label={t('pickCustomer')}
              active="all"
              onPick={(c) =>
                setCustomer({
                  id: c.id,
                  name: localizedName({ nameEn: c.nameEn, nameBn: c.nameBn ?? c.nameEn }, locale),
                })
              }
            />
            {chosen('customers', customer)}
          </div>
        </ReportSection>
      ) : null}
      {canSupplier ? (
        <ReportSection title={t('supplier')}>
          <div className="max-w-xl space-y-3">
            <SupplierPick slug={slug} businessId={businessId} onPick={setSupplier} />
            {chosen('suppliers', supplier)}
          </div>
        </ReportSection>
      ) : null}
    </ReportPage>
  );
}

/** Suppliers are few: the first ten matching the search. */
function SupplierPick({
  slug,
  businessId,
  onPick,
}: Props & { onPick: (supplier: Picked) => void }) {
  const t = useTranslations('dealership.reports.statements');
  const locale = useLocale();
  const [search, setSearch] = useState('');
  const query = useSuppliers(slug, businessId, { search: search || undefined, page: 1 });
  const name = (s: { nameEn: string; nameBn?: string | null }) =>
    localizedName({ nameEn: s.nameEn, nameBn: s.nameBn ?? s.nameEn }, locale);
  return (
    <SearchSelect
      label={t('pickSupplier')}
      placeholder={t('chooseSupplier')}
      searchPlaceholder={t('searchSupplier')}
      items={query.data?.items ?? []}
      getKey={(s) => s.id}
      onSelect={(s) => onPick({ id: s.id, name: name(s) })}
      onSearch={setSearch}
      isLoading={query.isPending}
      hasMore={false}
      isLoadingMore={false}
      onLoadMore={() => undefined}
      emptyText={t('noSupplier')}
      loadingText={t('loading')}
      renderItem={(s) => (
        <span>
          <span className="font-mono text-xs text-fg-muted">{s.code}</span> {name(s)}
        </span>
      )}
    />
  );
}
