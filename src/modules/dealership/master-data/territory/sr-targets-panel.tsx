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
import { cleanQuantityInput, isPositiveQuantity } from '@/core/lib/quantity';
import { Button } from '@/core/ui/button';
import { cn } from '@/core/ui/cn';
import { EmptyState } from '@/core/ui/empty-state';
import { FilterBar, table } from '@/core/ui/list';
import { Modal } from '@/core/ui/modal';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { fieldInput, fieldLabel } from '@/core/ui/filter-bar';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { useSetSrTarget, useSrPerformance } from '../api';
import { Money } from '../shared/display';
import { MoneyInput, TextInput } from '../shared/fields';
import { FormError, ListSkeleton, LoadError, Notice } from '../shared/states';
import type { SrMonth, SrTargetQuantity } from '../types';
import { Progress, UnitLines, useUnitNames } from './unit-targets';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** `?month=YYYY-MM` from the URL; anything else means "this month" (the API's). */
export function useMonthParam() {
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

export function MonthField({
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

export { Progress } from './unit-targets';

/**
 * "৳6,000 of ৳1,20,000", or only the amount when there is no target. In a KPI card (`card`) the
 * target is drawn smaller and the line may wrap between the two figures, so nothing leaves the card.
 */
export function Achieved({
  amount,
  target,
  card = false,
}: {
  amount: string;
  target?: string | null;
  card?: boolean;
}) {
  const t = useTranslations('dealership.srTargets');
  const hasTarget = target !== undefined && target !== null;
  if (card) {
    return (
      <span className="block min-w-0">
        <Money value={amount} className="font-semibold whitespace-nowrap" />
        {hasTarget ? (
          <span className="text-sm font-medium whitespace-nowrap text-fg-muted">
            {' '}
            {t('of')} <Money value={target} />
          </span>
        ) : null}
      </span>
    );
  }
  return (
    <span className="block whitespace-nowrap">
      <Money value={amount} className="font-semibold" />
      {hasTarget ? (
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
                        {t('byUnit')}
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
                          <Link
                            href={`/b/${encodeURIComponent(slug)}/customers/salesmen/${encodeURIComponent(row.user.id)}`}
                            prefetch={false}
                            className="hover:underline"
                          >
                            {row.user.name}
                          </Link>
                        </th>
                        <td className={table.td}>
                          <UnitLines
                            slug={slug}
                            businessId={businessId}
                            lines={row.units}
                            name={row.user.name}
                          />
                        </td>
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
                    <MonthCard slug={slug} businessId={businessId} row={row} />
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

/** One salesman's month as a card: the team list on a phone. */
function MonthCard({ slug, businessId, row }: { slug: string; businessId: string; row: SrMonth }) {
  const t = useTranslations('dealership.srTargets');
  const format = useFormat();
  return (
    <div className="space-y-2">
      <span className="block font-medium">{row.user.name}</span>
      <dl className="grid gap-2 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <dt className="text-sm text-fg-muted">{t('byUnit')}</dt>
          <dd>
            <UnitLines slug={slug} businessId={businessId} lines={row.units} name={row.user.name} />
          </dd>
        </div>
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

const FIELDS = ['userId', 'month', 'salesTarget', 'collectionTarget', 'note'] as const;
type Field = (typeof FIELDS)[number];

/**
 * Set or change one salesman's targets for the month on screen (`sr.target.manage`). The main
 * target is per unit, one field for each unit the business sells in (`GET product-units`); taka
 * is optional, below. At least one is needed. The whole target is sent each time.
 */
export function SetTargetDialog({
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
  const unitInfo = useUnitNames(slug, businessId);
  // Units of the settings, then any the target has that the settings no longer list.
  const unitKeys = [
    ...unitInfo.units.map((unit) => unit.key),
    ...(row.target?.quantities ?? [])
      .map((line) => line.unitKey)
      .filter((key) => !unitInfo.units.some((unit) => unit.key === key)),
  ];
  const [amounts, setAmounts] = useState<Record<string, string>>(() =>
    Object.fromEntries((row.target?.quantities ?? []).map((line) => [line.unitKey, line.quantity])),
  );
  const [sales, setSales] = useState(strip(row.target?.salesTarget));
  const [collection, setCollection] = useState(strip(row.target?.collectionTarget));
  const [note, setNote] = useState(row.target?.note ?? '');
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [unitErrors, setUnitErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (inFlight.current) return;
    const quantities: SrTargetQuantity[] = [];
    const badUnits: Record<string, string> = {};
    for (const key of unitKeys) {
      const value = cleanQuantityInput(amounts[key] ?? '');
      if (!value) continue;
      if (isPositiveQuantity(value, unitInfo.decimalsOf(key))) {
        quantities.push({ unitKey: key, quantity: value });
      } else badUnits[key] = t('srTargets.quantityInvalid');
    }
    const salesValue = cleanMoneyInput(sales);
    const collectionValue = cleanMoneyInput(collection);
    setErrors({});
    setUnitErrors(badUnits);
    setServerError(null);
    if (Object.keys(badUnits).length) return;
    if (quantities.length === 0 && !salesValue && !collectionValue) {
      setServerError(t('srTargets.atLeastOne'));
      return;
    }
    inFlight.current = true;
    try {
      await save.mutateAsync({
        userId: row.user.id,
        month,
        quantities,
        ...(salesValue ? { salesTarget: salesValue } : {}),
        ...(collectionValue ? { collectionTarget: collectionValue } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      onSaved(t('srTargets.saved', { name: row.user.name }));
      onClose();
    } catch (caught) {
      // `quantities.<n>.…` points at the n-th unit sent; it goes back under that unit's field.
      const lineFields = quantities.flatMap((_, index) => [
        `quantities.${String(index)}.quantity`,
        `quantities.${String(index)}.unitKey`,
      ]);
      const split = errorMessage.split(caught, [...FIELDS, ...lineFields]);
      const fromLines: Record<string, string> = {};
      const fields: Partial<Record<Field, string>> = {};
      for (const [field, message] of Object.entries(split.fields) as [string, string][]) {
        const line = /^quantities\.(\d+)\./.exec(field);
        const unitKey = line ? quantities[Number(line[1])]?.unitKey : undefined;
        if (unitKey) fromLines[unitKey] = message;
        else if ((FIELDS as readonly string[]).includes(field)) fields[field as Field] = message;
      }
      setErrors(fields);
      setUnitErrors(fromLines);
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
        <fieldset className="space-y-2 rounded-card border border-primary/30 bg-surface-muted p-2">
          <legend className="px-1 text-sm font-semibold">{t('srTargets.unitTitle')}</legend>
          <p className="text-sm text-fg-muted">{t('srTargets.unitIntro')}</p>
          {unitInfo.isPending && unitKeys.length === 0 ? (
            <p className="text-sm text-fg-muted" role="status">
              {t('srTargets.unitsLoading')}
            </p>
          ) : (
            unitKeys.map((key) => {
              const unit = unitInfo.nameOf(key);
              const decimals = unitInfo.decimalsOf(key);
              return (
                <TextInput
                  key={key}
                  id={`${id}-unit-${key}`}
                  label={t('srTargets.unitTarget', { unit })}
                  hint={
                    decimals > 0
                      ? t('srTargets.unitHintDecimals', { decimals })
                      : t('srTargets.unitHintWhole', { unit })
                  }
                  inputMode={decimals > 0 ? 'decimal' : 'numeric'}
                  maxLength={16}
                  value={amounts[key] ?? ''}
                  onChange={(value) => setAmounts((now) => ({ ...now, [key]: value }))}
                  error={unitErrors[key]}
                />
              );
            })
          )}
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">{t('srTargets.takaTitle')}</legend>
          <p className="text-sm text-fg-muted">{t('srTargets.takaIntro')}</p>
          <MoneyInput
            id={`${id}-sales`}
            label={t('srTargets.salesTarget')}
            hint={t('srTargets.salesTargetHint')}
            value={sales}
            onChange={setSales}
            error={errors.salesTarget}
          />
          <MoneyInput
            id={`${id}-collection`}
            label={t('srTargets.collectionTarget')}
            hint={t('srTargets.collectionTargetHint')}
            value={collection}
            onChange={setCollection}
            error={errors.collectionTarget}
          />
        </fieldset>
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

/** "120000.00" → "120000" for the input (whole taka only); nothing for no target. */
function strip(value: string | null | undefined) {
  return value ? value.replace(/\.00$/, '') : '';
}
