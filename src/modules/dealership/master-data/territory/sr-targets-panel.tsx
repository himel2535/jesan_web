'use client';

import { Target } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState, type FormEvent } from 'react';
import { useErrorMessage } from '@/core/api/field-errors';
import { useCan } from '@/core/auth/can';
import { useFormat } from '@/core/i18n/use-format';
import { cleanMoneyInput } from '@/core/lib/money';
import { Button } from '@/core/ui/button';
import { cn } from '@/core/ui/cn';
import { EmptyState } from '@/core/ui/empty-state';
import { FilterBar, table } from '@/core/ui/list';
import { Modal } from '@/core/ui/modal';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { fieldInput, fieldLabel } from '@/core/ui/filter-bar';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { useMySrMonth, useSetSrTarget, useSrPerformance } from '../api';
import { Money } from '../shared/display';
import { MoneyInput, TextInput } from '../shared/fields';
import { FormError, ListSkeleton, LoadError, Notice } from '../shared/states';
import type { SrMonth } from '../types';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** `?month=YYYY-MM` from the URL; anything else means "this month" (the API's). */
function useMonthParam() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const raw = search.get('month') ?? '';
  const month = MONTH.test(raw) ? raw : undefined;
  const setMonth = (next: string) => {
    const params = new URLSearchParams(search.toString());
    if (MONTH.test(next)) params.set('month', next);
    else params.delete('month');
    params.delete('page');
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };
  return { month, page: parsePageParam(search.get('page')), setMonth };
}

function MonthField({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (month: string) => void;
}) {
  const t = useTranslations('dealership.srTargets');
  return (
    <div className="relative w-full md:w-48">
      <label htmlFor={id} className={fieldLabel}>
        {t('month')}
      </label>
      <input
        id={id}
        type="month"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={fieldInput}
      />
    </div>
  );
}

/** The percent of a target the API worked out, as a bar under the amount; nothing without a target. */
function Progress({ value, label }: { value: number | null; label: string }) {
  const format = useFormat();
  if (value === null) return null;
  return (
    <span className="mt-1 flex min-w-24 items-center gap-1.5">
      <span
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(value, 100)}
        className="h-2 flex-1 overflow-hidden rounded-full bg-surface-muted"
      >
        <span
          className={cn('block h-full rounded-full', value >= 100 ? 'bg-success' : 'bg-primary')}
          style={{ width: `${String(Math.min(value, 100))}%` }}
        />
      </span>
      <span className="text-xs text-fg-muted tabular-nums">
        {format.number(value)}
        {'%'}
      </span>
    </span>
  );
}

/** "৳6,000 of ৳1,20,000", or only the amount when there is no target. */
function Achieved({ amount, target }: { amount: string; target?: string }) {
  const t = useTranslations('dealership.srTargets');
  return (
    <span className="block whitespace-nowrap">
      <Money value={amount} className="font-semibold" />
      {target !== undefined ? (
        <span className="text-fg-muted">
          {' '}
          {t('of')} <Money value={target} />
        </span>
      ) : null}
    </span>
  );
}

/**
 * Every salesman's month (`sr.performance.view`): targets, what they achieved (deliveries and
 * collections credited to them, summed by the API), their customers and what those owe now. With
 * `sr.target.manage`, "Set target" opens a dialog. `?month=` and `?page=` live in the URL.
 */
export function SrTargetsPanel({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.srTargets');
  const format = useFormat();
  const isDesktop = useIsDesktop();
  const canSet = useCan('sr.target.manage');
  const { month, page, setMonth } = useMonthParam();
  const query = useSrPerformance(slug, businessId, { month, page });
  const [editing, setEditing] = useState<SrMonth | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const items = query.data?.items ?? [];
  const shownMonth = month ?? query.data?.month ?? '';
  const showDue = items.some((row) => row.dueAmount !== undefined);
  const customersHref = (row: SrMonth) =>
    `/b/${encodeURIComponent(slug)}/customers?sr=${encodeURIComponent(row.user.id)}`;

  const actions = (row: SrMonth) => (
    <span className="inline-flex flex-wrap justify-end gap-2">
      {canSet ? (
        <Button
          variant="secondary"
          onClick={() => {
            setNotice(null);
            setEditing(row);
          }}
          aria-label={t('setFor', { name: row.user.name })}
        >
          {row.target ? t('change') : t('set')}
        </Button>
      ) : null}
      <Link
        href={customersHref(row)}
        prefetch={false}
        className="inline-flex min-h-10 items-center rounded-lg border border-border px-3 text-sm font-medium hover:bg-surface-muted"
        aria-label={t('customersOf', { name: row.user.name })}
      >
        {t('customers')}
      </Link>
    </span>
  );

  return (
    <div className="space-y-2">
      <FilterBar
        search={
          <div className="flex items-center gap-3">
            <MonthField id="sr-month" value={shownMonth} onChange={setMonth} />
            <p className="hidden min-w-64 text-sm text-fg-muted md:block">{t('intro')}</p>
          </div>
        }
      />
      <Notice>{notice}</Notice>

      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState icon={Target} title={t('emptyTitle')} description={t('emptyDescription')} />
      ) : (
        <>
          <div className={cn(query.isPlaceholderData && 'opacity-60')} aria-busy={query.isFetching}>
            {isDesktop ? (
              <div className={table.wrap}>
                <table className={table.table}>
                  <thead className={table.head}>
                    <tr>
                      <th scope="col" className={table.th}>
                        {t('salesman')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('sales')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('collection')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('customers')}
                      </th>
                      {showDue ? (
                        <th scope="col" className={table.th}>
                          {t('due')}
                        </th>
                      ) : null}
                      <th scope="col" className={table.th}>
                        <span className="sr-only">{t('actions')}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((row) => (
                      <tr key={row.user.id} className={table.row}>
                        <th scope="row" className={cn(table.td, 'font-medium')}>
                          {row.user.name}
                        </th>
                        <td className={table.td}>
                          <Achieved amount={row.salesAmount} target={row.target?.salesTarget} />
                          <Progress
                            value={row.salesProgress}
                            label={t('salesProgress', { name: row.user.name })}
                          />
                        </td>
                        <td className={table.td}>
                          <Achieved
                            amount={row.collectionAmount}
                            target={row.target?.collectionTarget}
                          />
                          <Progress
                            value={row.collectionProgress}
                            label={t('collectionProgress', { name: row.user.name })}
                          />
                        </td>
                        <td className={cn(table.td, 'tabular-nums')}>
                          {format.number(row.customerCount)}
                        </td>
                        {showDue ? (
                          <td className={table.td}>
                            {row.dueAmount !== undefined ? (
                              <>
                                <Money value={row.dueAmount} className="font-semibold" />
                                <span className="block text-xs text-fg-muted">
                                  {t('owing', { count: row.dueCustomerCount ?? 0 })}
                                </span>
                              </>
                            ) : null}
                          </td>
                        ) : null}
                        <td className={cn(table.td, 'py-2 text-right')}>{actions(row)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <ul className="space-y-2">
                {items.map((row) => (
                  <li
                    key={row.user.id}
                    className="rounded-card border border-border bg-surface p-2"
                  >
                    <MonthCard row={row} />
                    <div className="mt-2 flex justify-end">{actions(row)}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Pagination totalItems={query.data.total} pageSize={query.data.pageSize || PAGE_SIZE} />
        </>
      )}

      {editing && query.data ? (
        <SetTargetDialog
          slug={slug}
          businessId={businessId}
          row={editing}
          month={query.data.month}
          onClose={() => setEditing(null)}
          onSaved={setNotice}
        />
      ) : null}
    </div>
  );
}

/** One salesman's month as a card: the team list on a phone, and a salesman's own page. */
function MonthCard({ row, heading = false }: { row: SrMonth; heading?: boolean }) {
  const t = useTranslations('dealership.srTargets');
  const format = useFormat();
  return (
    <div className="space-y-2">
      {heading ? null : <span className="block font-medium">{row.user.name}</span>}
      <dl className="grid gap-2 sm:grid-cols-2">
        <div>
          <dt className="text-sm text-fg-muted">{t('sales')}</dt>
          <dd>
            <Achieved amount={row.salesAmount} target={row.target?.salesTarget} />
            <Progress
              value={row.salesProgress}
              label={t('salesProgress', { name: row.user.name })}
            />
          </dd>
        </div>
        <div>
          <dt className="text-sm text-fg-muted">{t('collection')}</dt>
          <dd>
            <Achieved amount={row.collectionAmount} target={row.target?.collectionTarget} />
            <Progress
              value={row.collectionProgress}
              label={t('collectionProgress', { name: row.user.name })}
            />
          </dd>
        </div>
        <div>
          <dt className="text-sm text-fg-muted">{t('customers')}</dt>
          <dd className="tabular-nums">{format.number(row.customerCount)}</dd>
        </div>
        {row.dueAmount !== undefined ? (
          <div>
            <dt className="text-sm text-fg-muted">{t('due')}</dt>
            <dd>
              <Money value={row.dueAmount} className="font-semibold" />{' '}
              <span className="text-xs text-fg-muted">
                {t('owing', { count: row.dueCustomerCount ?? 0 })}
              </span>
            </dd>
          </div>
        ) : null}
      </dl>
      {row.target?.note ? <p className="text-sm text-fg-muted">{row.target.note}</p> : null}
    </div>
  );
}

/** A salesman's own month (`GET sr-performance/me`): their targets, progress and customers. */
export function MySrMonthPanel({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.srTargets');
  const { month, setMonth } = useMonthParam();
  const query = useMySrMonth(slug, businessId, month);
  return (
    <div className="space-y-2">
      <FilterBar
        search={
          <div className="flex items-center gap-3">
            <MonthField
              id="sr-my-month"
              value={month ?? query.data?.month ?? ''}
              onChange={setMonth}
            />
            <p className="hidden min-w-64 text-sm text-fg-muted md:block">{t('myIntro')}</p>
          </div>
        }
      />
      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <section
          aria-labelledby="sr-my-heading"
          className={cn(
            'rounded-card border border-border bg-surface p-3',
            query.isPlaceholderData && 'opacity-60',
          )}
        >
          <h2 id="sr-my-heading" className="mb-2 font-semibold">
            {query.data.target ? t('myTitle') : t('myNoTarget')}
          </h2>
          <MonthCard row={query.data} heading />
          <Link
            href={`/b/${encodeURIComponent(slug)}/customers`}
            prefetch={false}
            className="mt-2 inline-flex min-h-10 items-center text-sm font-medium text-primary hover:underline"
          >
            {t('myCustomers')}
          </Link>
        </section>
      )}
    </div>
  );
}

const FIELDS = ['userId', 'month', 'salesTarget', 'collectionTarget', 'note'] as const;

/** Set or change one salesman's targets for the month on screen (`sr.target.manage`). */
function SetTargetDialog({
  slug,
  businessId,
  row,
  month,
  onClose,
  onSaved,
}: {
  slug: string;
  businessId: string;
  row: SrMonth;
  month: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const t = useTranslations('dealership');
  const format = useFormat();
  const id = useId();
  const errorMessage = useErrorMessage();
  const save = useSetSrTarget(slug, businessId);
  const [sales, setSales] = useState(row.target ? strip(row.target.salesTarget) : '');
  const [collection, setCollection] = useState(
    row.target ? strip(row.target.collectionTarget) : '',
  );
  const [note, setNote] = useState(row.target?.note ?? '');
  const [errors, setErrors] = useState<Partial<Record<(typeof FIELDS)[number], string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (inFlight.current) return;
    const found: typeof errors = {};
    if (!sales.trim()) found.salesTarget = t('common.required');
    if (!collection.trim()) found.collectionTarget = t('common.required');
    setErrors(found);
    setServerError(null);
    if (Object.keys(found).length) return;
    inFlight.current = true;
    try {
      await save.mutateAsync({
        userId: row.user.id,
        month,
        salesTarget: cleanMoneyInput(sales),
        collectionTarget: cleanMoneyInput(collection),
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      onSaved(t('srTargets.saved', { name: row.user.name }));
      onClose();
    } catch (caught) {
      const split = errorMessage.split(caught, FIELDS);
      setErrors(split.fields);
      setServerError(split.form);
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <Modal
      open
      onClose={() => (save.isPending ? undefined : onClose())}
      title={t('srTargets.dialogTitle', {
        name: row.user.name,
        month: format.date(`${month}-01T00:00:00+06:00`, { month: 'long', year: 'numeric' }),
      })}
    >
      <form noValidate onSubmit={onSubmit} className="space-y-2.5">
        <FormError message={serverError} />
        <MoneyInput
          id={`${id}-sales`}
          label={t('srTargets.salesTarget')}
          hint={t('srTargets.salesTargetHint')}
          value={sales}
          onChange={setSales}
          error={errors.salesTarget}
          required
        />
        <MoneyInput
          id={`${id}-collection`}
          label={t('srTargets.collectionTarget')}
          hint={t('srTargets.collectionTargetHint')}
          value={collection}
          onChange={setCollection}
          error={errors.collectionTarget}
          required
        />
        <TextInput
          id={`${id}-note`}
          label={t('srTargets.note')}
          value={note}
          onChange={setNote}
          error={errors.note}
          maxLength={500}
        />
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={save.isPending} aria-busy={save.isPending}>
            {save.isPending ? t('common.saving') : t('common.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** "120000.00" → "120000" for the input (whole taka only). */
function strip(value: string) {
  return value.replace(/\.00$/, '');
}
