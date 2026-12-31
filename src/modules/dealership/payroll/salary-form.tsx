'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { useErrorMessage } from '@/core/api/field-errors';
import { businessToday } from '@/core/i18n/format';
import { newIdempotencyKey } from '@/core/approvals/api';
import { MONEY_PATTERN, cleanMoneyInput } from '@/core/lib/money';
import { Button } from '@/core/ui/button';
import { FormActions, FormCard, FormPanel, FormSection, formGrid3 } from '@/core/ui/form-layout';
import { MoneyInWords } from '@/core/ui/money-in-words';
import { Field, describedBy, inputClass } from '@/core/ui/text-field';
import { AccountField, useAccountChoice } from '../bank-accounts/account-field';
import { useMethodLabel } from '../expenses/shared';
import { TextInput } from '../master-data/shared/fields';
import { FormError, FormSkeleton, Notice } from '../master-data/shared/states';
import { useCreateSalaryPayment, useEmployees, useSalaryMethods } from './api';
import { MonthField, useThisMonth } from './month';
import { LIMITS } from './types';
import type { SalaryPaymentInput } from './types';

type Errors = Record<string, string | undefined>;

/**
 * Pay one person (`salary.payment.create`). The amount is free — the whole salary, a part of it
 * or an advance — and `periodMonth` says which month it is for, whatever day it is handed over.
 * The API writes the expense and the cash-book line in the same transaction.
 */
export function SalaryForm({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.payroll.salary');
  const tc = useTranslations('dealership.common');
  const ta = useTranslations('dealership.bankAccounts.field');
  const te = useTranslations('dealership.expenses');
  const id = useId();
  const router = useRouter();
  const params = useSearchParams();
  const methodLabel = useMethodLabel();
  const errorMessage = useErrorMessage();
  const thisMonth = useThisMonth();
  const employees = useEmployees(slug, businessId, { active: 'true', sort: 'name', page: 1 });
  const methods = useSalaryMethods(slug, businessId);
  const create = useCreateSalaryPayment(slug, businessId);
  const [idempotencyKey] = useState(newIdempotencyKey);
  const inFlight = useRef(false);
  const today = useMemo(() => businessToday(), []);

  const [employeeId, setEmployeeId] = useState(params.get('employeeId') ?? '');
  const [periodMonth, setPeriodMonth] = useState(params.get('periodMonth') ?? thisMonth);
  const [date, setDate] = useState(today);
  const [method, setMethod] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const chosenMethod = method;
  const account = useAccountChoice(slug, businessId, chosenMethod);
  const chosen = (employees.data?.items ?? []).find((e) => e.id === employeeId);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;
    const found: Errors = {};
    if (!employeeId) found['employeeId'] = tc('required');
    if (!periodMonth) found['periodMonth'] = t('form.periodMonthRequired');
    const clean = cleanMoneyInput(amount);
    if (!MONEY_PATTERN.test(clean) || !/[1-9]/.test(clean)) {
      found['amount'] = t('form.amountRequired');
    }
    if (!chosenMethod) found['method'] = te('methodRequired');
    if (account.missing) found['accountId'] = ta('required');
    if (!date) found['paymentDate'] = tc('required');
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;

    const body: SalaryPaymentInput = {
      employeeId,
      periodMonth,
      amount: clean,
      method: chosenMethod,
      paymentDate: date,
    };
    if (account.accountId) body.accountId = account.accountId;
    if (note.trim()) body.note = note.trim();

    inFlight.current = true;
    try {
      const saved = await create.mutateAsync({ body, idempotencyKey });
      router.push(
        `/b/${encodeURIComponent(slug)}/salary-payments/${saved.payment.id}?saved=created`,
      );
    } catch (cause) {
      const split = errorMessage.split(cause, [
        'employeeId',
        'periodMonth',
        'amount',
        'method',
        'accountId',
        'paymentDate',
        'note',
      ]);
      setErrors(split.fields);
      setFormError(split.form);
      inFlight.current = false;
    }
  };

  if (employees.isPending || methods.isPending) return <FormSkeleton />;
  const fid = (key: string) => `${id}-${key}`;

  return (
    <FormCard onSubmit={onSubmit}>
      <FormError message={formError} />
      <FormPanel>
        <FormSection>
          <div className={formGrid3}>
            <Field id={fid('employee')} label={t('employee')} error={errors['employeeId']}>
              <select
                id={fid('employee')}
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                aria-invalid={Boolean(errors['employeeId']) || undefined}
                className={inputClass}
              >
                <option value="">{t('employeeChoose')}</option>
                {(employees.data?.items ?? []).map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            </Field>
            <MonthField
              asFilter={false}
              id={fid('month')}
              label={t('periodMonth')}
              hint={t('periodMonthHint')}
              value={periodMonth}
              onChange={setPeriodMonth}
              error={errors['periodMonth']}
            />
            <Field id={fid('date')} label={t('paymentDate')} error={errors['paymentDate']}>
              <input
                id={fid('date')}
                type="date"
                max={today}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                aria-invalid={Boolean(errors['paymentDate']) || undefined}
                className={inputClass}
              />
            </Field>
            <Field id={fid('method')} label={t('method')} error={errors['method']}>
              <select
                id={fid('method')}
                value={chosenMethod}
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
            <AccountField id={fid('account')} choice={account} error={errors['accountId']} />
            <Field
              id={fid('amount')}
              label={t('amount')}
              hint={t('amountHint')}
              error={errors['amount']}
            >
              <input
                id={fid('amount')}
                inputMode="numeric"
                autoComplete="off"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                aria-invalid={Boolean(errors['amount']) || undefined}
                aria-describedby={describedBy(fid('amount'), {
                  error: Boolean(errors['amount']),
                  hint: true,
                })}
                className={inputClass}
              />
              <MoneyInWords value={amount} />
            </Field>
            <TextInput
              id={fid('note')}
              label={t('note')}
              value={note}
              onChange={setNote}
              error={errors['note']}
              maxLength={LIMITS.note}
            />
          </div>
          {/* The agreed figure is only a reminder: the amount above is whatever is handed over. */}
          {chosen?.monthlySalary !== undefined ? (
            <Notice>
              {t('agreedSalary')}: {chosen.monthlySalary}
            </Notice>
          ) : null}
        </FormSection>
      </FormPanel>

      <FormActions>
        <Button type="submit" size="lg" disabled={create.isPending} aria-busy={create.isPending}>
          {create.isPending ? tc('saving') : tc('save')}
        </Button>
        <Button
          variant="secondary"
          size="lg"
          onClick={() => router.back()}
          disabled={create.isPending}
        >
          {tc('cancel')}
        </Button>
      </FormActions>
    </FormCard>
  );
}
