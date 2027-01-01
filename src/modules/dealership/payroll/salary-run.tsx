'use client';

import { Users, Wallet } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
import { useErrorMessage } from '@/core/api/field-errors';
import { newIdempotencyKey } from '@/core/approvals/api';
import { useFormat } from '@/core/i18n/use-format';
import { Button } from '@/core/ui/button';
import { cn } from '@/core/ui/cn';
import { ConfirmDialog } from '@/core/ui/confirm-dialog';
import { EmptyState } from '@/core/ui/empty-state';
import { FilterBar, FilterSelect } from '@/core/ui/filter-bar';
import { table } from '@/core/ui/list';
import { CardList, MobileCard } from '@/core/ui/mobile-card';
import { Pagination } from '@/core/ui/pagination';
import { PAGE_SIZE, parsePageParam } from '@/core/ui/pagination-logic';
import { Field, inputClass } from '@/core/ui/text-field';
import { useIsDesktop } from '@/core/ui/use-media-query';
import { AccountField, useAccountChoice } from '../bank-accounts/account-field';
import { useMethodLabel, useSetFilters } from '../expenses/shared';
import { ListSkeleton } from '../expenses/skeletons';
import { Money, useNameOf } from '../master-data/shared/display';
import { LoadError, Notice } from '../master-data/shared/states';
import { useCreateSalaryBatch, useDesignations, useSalaryMethods, useSalaryMonth } from './api';
import { MonthField, useMonthLabel, useThisMonth } from './month';
import { SalarySummaryCards } from './salary-summary-cards';
import { cleanMoneyInput, MONEY_PATTERN, sumMoney } from '@/core/lib/money';
import { SALARY_BATCH_LIMIT, type SalaryBatchInput, type SalaryMonthRow } from './types';

/**
 * The monthly run: everyone still on the books for one month, what each is agreed, what they have
 * had and what is left. Choosing people and pressing pay sends ONE request
 * (`POST salary-payments/batch`): one transaction, so a wrong line writes nobody.
 *
 * The amount of each line starts at what is left, and may be changed: a part, an advance or more
 * than the agreed figure are all allowed, as the API allows them.
 */
export function SalaryRun({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.payroll.salary');
  const tr = useTranslations('dealership.payroll.salary.runScreen');
  const tc = useTranslations('dealership.common');
  const tp = useTranslations('dealership.payroll');
  const te = useTranslations('dealership.expenses');
  const ta = useTranslations('dealership.bankAccounts.field');
  const id = useId();
  const params = useSearchParams();
  const format = useFormat();
  const nameOf = useNameOf();
  const isDesktop = useIsDesktop();
  const methodLabel = useMethodLabel();
  const setFilters = useSetFilters();
  const thisMonth = useThisMonth();
  const monthLabel = useMonthLabel();
  const errorMessage = useErrorMessage();

  const periodMonth = params.get('periodMonth') || thisMonth;
  const designationId = params.get('designationId') || undefined;
  const page = parsePageParam(params.get('page'));
  const query = useSalaryMonth(slug, businessId, { periodMonth, designationId, page });
  const designations = useDesignations(slug, businessId, 'true');
  const methods = useSalaryMethods(slug, businessId);
  const batch = useCreateSalaryBatch(slug, businessId);

  const [method, setMethod] = useState('');
  const account = useAccountChoice(slug, businessId, method);
  // Who is being paid, and how much each. Keyed by employee id, kept while paging.
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const inFlight = useRef(false);

  const rows = query.data?.items ?? [];
  // The month the listed figures are really for, as the API reports it; the write uses the same,
  // so a run started just before midnight cannot book a different month from the one on screen.
  const shownMonth = query.data?.periodMonth ?? periodMonth;
  const chosenIds = Object.keys(chosen);
  // Only for the line under the button: the API's own total is what the records carry.
  const total =
    sumMoney(
      chosenIds.map((key) => {
        const clean = cleanMoneyInput(chosen[key] ?? '');
        return MONEY_PATTERN.test(clean) ? clean : '0';
      }),
    ) ?? '0';

  // What is left is only the starting figure; the owner may type any amount over it. Someone
  // already paid in full starts empty, so a leftover zero cannot be sent by mistake.
  const startAmount = (row: SalaryMonthRow) => (Number(row.remaining) > 0 ? row.remaining : '');

  const toggle = (row: SalaryMonthRow) =>
    setChosen((current) => {
      const next = { ...current };
      if (row.employee.id in next) delete next[row.employee.id];
      else next[row.employee.id] = startAmount(row);
      return next;
    });

  const setAmount = (employeeId: string, value: string) =>
    setChosen((current) => ({ ...current, [employeeId]: value }));

  /** Everyone on this page who still has something left; the rest are already paid. */
  const chooseAll = () =>
    setChosen((current) => {
      const next = { ...current };
      for (const row of rows)
        if (Number(row.remaining) > 0) next[row.employee.id] ??= row.remaining;
      return next;
    });

  /** What is wrong before anything is sent, so the confirm box never opens over an error. */
  const check = () => {
    const found: Record<string, string | undefined> = {};
    if (chosenIds.length === 0) found['items'] = tr('nobodyChosen');
    if (!method) found['method'] = te('methodRequired');
    if (account.missing) found['accountId'] = ta('required');
    for (const employeeId of chosenIds) {
      const clean = cleanMoneyInput(chosen[employeeId] ?? '');
      if (!MONEY_PATTERN.test(clean) || !/[1-9]/.test(clean)) {
        found[`amount-${employeeId}`] = t('form.amountRequired');
      }
    }
    setErrors(found);
    // One line above the button says what is wrong; each bad box is marked as well.
    setFormError(
      Object.keys(found).some((key) => key.startsWith('amount-')) ? tr('amountsRequired') : null,
    );
    return !Object.values(found).some(Boolean);
  };

  const pay = async () => {
    if (inFlight.current) return;
    const body: SalaryBatchInput = {
      periodMonth: shownMonth,
      method,
      items: chosenIds.map((employeeId) => ({
        employeeId,
        amount: cleanMoneyInput(chosen[employeeId] ?? ''),
      })),
    };
    if (account.accountId) body.accountId = account.accountId;

    inFlight.current = true;
    try {
      await batch.mutateAsync({ body, idempotencyKey });
      setChosen({});
      setConfirming(false);
      setNotice(tr('done'));
      // A new key, so the next run is a new write and not the same one again.
      setIdempotencyKey(newIdempotencyKey());
    } catch (cause) {
      const split = errorMessage.split(cause, ['items', 'method', 'accountId', 'periodMonth']);
      setErrors(split.fields);
      setFormError(split.form);
      setConfirming(false);
    } finally {
      inFlight.current = false;
    }
  };

  const tooMany = chosenIds.length > SALARY_BATCH_LIMIT;

  return (
    <div className="space-y-2">
      <SalarySummaryCards slug={slug} businessId={businessId} periodMonth={shownMonth} />
      <FilterBar
        onClearAll={() => setFilters({ designationId: undefined, periodMonth: undefined })}
      >
        <MonthField
          id={`${id}-month`}
          label={t('periodMonth')}
          value={periodMonth}
          onChange={(value) => (setChosen({}), setFilters({ periodMonth: value }))}
        />
        {designations.data && designations.data.length > 0 ? (
          <FilterSelect
            id={`${id}-designation`}
            label={tp('designation')}
            value={designationId ?? ''}
            onChange={(value) => setFilters({ designationId: value || undefined })}
          >
            <option value="">{tp('designationAll')}</option>
            {designations.data.map((d) => (
              <option key={d.id} value={d.id}>
                {nameOf(d)}
              </option>
            ))}
          </FilterSelect>
        ) : null}
      </FilterBar>
      <Notice>{notice}</Notice>
      {formError ? (
        <p role="alert" className="rounded-card border border-danger px-3 py-2 text-sm text-danger">
          {formError}
        </p>
      ) : null}

      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title={t('runEmptyTitle')}
          description={t('runEmptyDescription')}
        />
      ) : (
        <>
          <div className={cn(query.isPlaceholderData && 'opacity-60')} aria-busy={query.isFetching}>
            {isDesktop ? (
              <div className={table.wrap}>
                <table className={table.table}>
                  <thead className={table.head}>
                    <tr>
                      <th scope="col" className={table.th}>
                        <button
                          type="button"
                          onClick={() => (chosenIds.length ? setChosen({}) : chooseAll())}
                          className="text-sm font-semibold underline-offset-2 hover:underline"
                        >
                          {chosenIds.length ? tr('chooseNobody') : tr('chooseEverybody')}
                        </button>
                      </th>
                      <th scope="col" className={table.th}>
                        {t('employee')}
                      </th>
                      <th scope="col" className={table.th}>
                        {tp('monthlySalary')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('paidThisMonth')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('remaining')}
                      </th>
                      <th scope="col" className={table.th}>
                        {t('amount')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => {
                      const picked = row.employee.id in chosen;
                      return (
                        <tr key={row.employee.id} className={table.row}>
                          <td className={table.td}>
                            <input
                              type="checkbox"
                              checked={picked}
                              onChange={() => toggle(row)}
                              aria-label={tr('choosePerson', { name: row.employee.name })}
                              className="size-4"
                            />
                          </td>
                          <th scope="row" className={cn(table.td, 'font-medium')}>
                            {row.employee.name}
                            <span className="block text-xs font-normal text-fg-muted">
                              {nameOf(row.employee.designation)}
                            </span>
                          </th>
                          <td className={table.td}>
                            <Money value={row.agreedSalary} />
                          </td>
                          <td className={table.td}>
                            <Money value={row.paidThisMonth} />
                            {row.paymentCount > 0 ? (
                              <span className="block text-xs text-fg-muted">
                                {format.number(row.paymentCount)}
                              </span>
                            ) : null}
                          </td>
                          <td className={table.td}>
                            <Money value={row.remaining} className="font-semibold" />
                          </td>
                          <td className={cn(table.td, 'py-2')}>
                            <input
                              inputMode="numeric"
                              autoComplete="off"
                              disabled={!picked}
                              value={picked ? (chosen[row.employee.id] ?? '') : ''}
                              onChange={(e) => setAmount(row.employee.id, e.target.value)}
                              aria-label={tr('amountForPerson', { name: row.employee.name })}
                              aria-invalid={
                                Boolean(errors[`amount-${row.employee.id}`]) || undefined
                              }
                              className={cn(inputClass, 'max-w-36')}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <CardList>
                {rows.map((row) => {
                  const picked = row.employee.id in chosen;
                  return (
                    <MobileCard
                      key={row.employee.id}
                      title={row.employee.name}
                      meta={nameOf(row.employee.designation)}
                      facts={[
                        { label: tp('monthlySalary'), value: <Money value={row.agreedSalary} /> },
                        { label: t('paidThisMonth'), value: <Money value={row.paidThisMonth} /> },
                        {
                          label: t('remaining'),
                          value: <Money value={row.remaining} />,
                          emphasis: true,
                        },
                      ]}
                      actions={
                        <label className="flex items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={picked}
                            onChange={() => toggle(row)}
                            className="size-4"
                          />
                          {tr('payThisPerson')}
                        </label>
                      }
                    >
                      {picked ? (
                        <input
                          inputMode="numeric"
                          autoComplete="off"
                          value={chosen[row.employee.id] ?? ''}
                          onChange={(e) => setAmount(row.employee.id, e.target.value)}
                          aria-label={tr('amountForPerson', { name: row.employee.name })}
                          className={cn(inputClass, 'mt-2')}
                        />
                      ) : null}
                    </MobileCard>
                  );
                })}
              </CardList>
            )}
          </div>
          <Pagination totalItems={query.data.total} pageSize={query.data.pageSize || PAGE_SIZE} />

          <div className="space-y-2 rounded-card border border-border bg-surface p-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <Field id={`${id}-method`} label={t('method')} error={errors['method']}>
                <select
                  id={`${id}-method`}
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                  aria-invalid={Boolean(errors['method']) || undefined}
                  className={inputClass}
                >
                  <option value="">{te('methodChoose')}</option>
                  {(methods.data ?? []).map((m) => (
                    <option key={m} value={m}>
                      {methodLabel(m)}
                    </option>
                  ))}
                </select>
              </Field>
              <AccountField id={`${id}-account`} choice={account} error={errors['accountId']} />
            </div>
            <p className="flex flex-wrap items-baseline gap-2 text-sm">
              <span className="text-fg-muted">
                {tr('chosen', { count: format.number(chosenIds.length) })}
              </span>
              <span className="font-semibold">
                {tr('total')}: <Money value={total} />
              </span>
            </p>
            {errors['items'] ? (
              <p role="alert" className="text-sm font-medium text-danger">
                {errors['items']}
              </p>
            ) : null}
            <Button
              size="lg"
              disabled={chosenIds.length === 0 || tooMany || batch.isPending}
              aria-busy={batch.isPending}
              onClick={() => (setFormError(null), check() && setConfirming(true))}
            >
              <Wallet aria-hidden className="size-4" />
              {tr('payChosen', { count: format.number(chosenIds.length) })}
            </Button>
          </div>
        </>
      )}

      <ConfirmDialog
        open={confirming}
        title={tr('payChosen', { count: format.number(chosenIds.length) })}
        confirmLabel={tc('save')}
        cancelLabel={tc('cancel')}
        pending={batch.isPending}
        pendingLabel={tc('saving')}
        onCancel={() => (batch.isPending ? undefined : setConfirming(false))}
        onConfirm={() => void pay()}
      >
        {tr('payAllBody', {
          count: format.number(chosenIds.length),
          total: format.money(total),
          month: monthLabel(shownMonth),
        })}
      </ConfirmDialog>
    </div>
  );
}
