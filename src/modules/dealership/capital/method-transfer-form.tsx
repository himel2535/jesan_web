'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { newIdempotencyKey } from '@/core/approvals/api';
import { useErrorMessage } from '@/core/api/field-errors';
import { businessToday } from '@/core/i18n/format';
import { useFormat } from '@/core/i18n/use-format';
import { MONEY_PATTERN, cleanMoneyInput } from '@/core/lib/money';
import { Button } from '@/core/ui/button';
import { FormActions, FormCard, FormPanel, FormSection } from '@/core/ui/form-layout';
import { FormSkeleton } from '@/core/ui/skeleton';
import { Field, describedBy, inputClass } from '@/core/ui/text-field';
import { MoneyInput, TextInput } from '../master-data/shared/fields';
import { FormError, LoadError } from '../master-data/shared/states';
import { useCreateMethodTransfer, useFundMethods, useFundPosition } from './api';
import { useMethodLabel } from './shared';
import { CAPITAL_LIMITS, type MethodTransferInput } from './types';
import { AccountField, useAccountChoice } from '../bank-accounts/account-field';
import { useAccountBalances } from '../bank-accounts/api';

type Errors = Record<string, string | undefined>;

/**
 * Move money between the business's own methods: bank to cash (a withdrawal), cash to bank (a
 * deposit), bank to bKash. Nothing enters or leaves the business, so profit and the total fund
 * stay; only which pocket holds the money changes. The "holds now" hint is jesan-api's own
 * `available` figure for the pocket; the API still decides (`FUND_INSUFFICIENT`).
 */
export function MethodTransferForm({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.capital');
  const tm = useTranslations('dealership.capital.methodTransfers');
  const tc = useTranslations('dealership.common');
  const ta = useTranslations('dealership.bankAccounts.field');
  const id = useId();
  const router = useRouter();
  const format = useFormat();
  const methodLabel = useMethodLabel();
  const errorMessage = useErrorMessage();
  const methods = useFundMethods(slug, businessId);
  const position = useFundPosition(slug, businessId);
  const create = useCreateMethodTransfer(slug, businessId);
  const [idempotencyKey] = useState(newIdempotencyKey);
  const inFlight = useRef(false);
  const today = useMemo(() => businessToday(), []);

  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [date, setDate] = useState(today);
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const available = useMemo(
    () => new Map((position.data?.fund.byMethod ?? []).map((row) => [row.method, row.available])),
    [position.data],
  );

  // The first pocket that holds money sends by default; the first other method receives.
  const chosenFrom =
    from || methods.data.find((m) => Number(available.get(m) ?? 0) > 0) || methods.data[0] || '';
  const fromAccount = useAccountChoice(slug, businessId, chosenFrom);
  const chosenTo = to || methods.data.find((m) => m !== chosenFrom) || '';
  const toAccount = useAccountChoice(slug, businessId, chosenTo);
  const [pickedFrom, setPickedFrom] = useState('');
  const fromAccountId = fromAccount.options.some((o) => o.id === pickedFrom) ? pickedFrom : '';
  const balances = useAccountBalances(slug, businessId);
  const balanceOf = (accountId: string) =>
    balances.data?.accounts.find((a) => a.id === accountId)?.balance;

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;
    const found: Errors = {};
    const clean = cleanMoneyInput(amount);
    if (!chosenFrom) found.fromMethod = t('methodRequired');
    if (!chosenTo) found.toMethod = t('methodRequired');
    if (toAccount.missing) found.toAccountId = ta('required');
    else if (chosenFrom === chosenTo && fromAccountId === toAccount.accountId)
      found.toMethod = tm('samePocket');
    if (!MONEY_PATTERN.test(clean) || !/[1-9]/.test(clean)) found.amount = t('amountInvalid');
    if (!date) found.entryDate = tc('required');
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;

    const input: MethodTransferInput = {
      fromMethod: chosenFrom,
      toMethod: chosenTo,
      amount: clean,
      entryDate: date,
    };
    if (fromAccountId) input.fromAccountId = fromAccountId;
    if (toAccount.accountId) input.toAccountId = toAccount.accountId;
    if (reference.trim()) input.reference = reference.trim();
    if (note.trim()) input.note = note.trim();

    inFlight.current = true;
    try {
      const saved = await create.mutateAsync({ input, idempotencyKey });
      router.push(
        `/b/${encodeURIComponent(slug)}/capital/method-transfers/${saved.id}?saved=created`,
      );
    } catch (cause) {
      const split = errorMessage.split(cause, [
        'fromMethod',
        'toMethod',
        'fromAccountId',
        'toAccountId',
        'amount',
        'entryDate',
        'reference',
        'note',
      ]);
      setErrors(split.fields);
      setFormError(split.form);
      inFlight.current = false;
    }
  };

  if (methods.isPending || position.isPending) return <FormSkeleton />;
  if (methods.isError)
    return <LoadError error={methods.error} onRetry={() => void methods.refetch()} />;
  const fid = (key: string) => `${id}-${key}`;
  const pending = create.isPending;
  const held = fromAccountId ? balanceOf(fromAccountId) : available.get(chosenFrom);

  const methodSelect = (
    key: 'fromMethod' | 'toMethod',
    value: string,
    set: (v: string) => void,
  ) => (
    <select
      id={fid(key)}
      value={value}
      onChange={(e) => set(e.target.value)}
      aria-invalid={Boolean(errors[key]) || undefined}
      aria-describedby={describedBy(fid(key), {
        hint: key === 'fromMethod',
        error: Boolean(errors[key]),
      })}
      className={inputClass}
    >
      {methods.data.map((m) => (
        <option key={m} value={m}>
          {methodLabel(m)}
        </option>
      ))}
    </select>
  );

  return (
    <FormCard onSubmit={onSubmit}>
      <FormError message={formError} />

      <FormPanel>
        <FormSection title={t('sections.route')} headingId={fid('route')}>
          <p className="text-sm text-fg-muted">{tm('intro')}</p>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            <Field
              id={fid('fromMethod')}
              label={tm('from')}
              hint={held === undefined ? undefined : tm('holds', { amount: format.money(held) })}
              error={errors.fromMethod}
            >
              {methodSelect('fromMethod', chosenFrom, setFrom)}
            </Field>
            {fromAccount.options.length === 0 ? null : (
              <Field id={fid('fromAccount')} label={tm('fromAccount')} error={errors.fromAccountId}>
                <select
                  id={fid('fromAccount')}
                  value={fromAccountId}
                  onChange={(e) => setPickedFrom(e.target.value)}
                  className={inputClass}
                >
                  <option value="">{tm('noAccount')}</option>
                  {fromAccount.options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.text}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field id={fid('toMethod')} label={tm('to')} error={errors.toMethod}>
              {methodSelect('toMethod', chosenTo, setTo)}
            </Field>
            <AccountField
              id={fid('toAccount')}
              choice={toAccount}
              label={tm('toAccount')}
              error={errors.toAccountId}
            />
          </div>
        </FormSection>
        <FormSection title={t('sections.money')} headingId={fid('money')}>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            <MoneyInput
              id={fid('amount')}
              label={t('common.amount')}
              hint={t('amountHint')}
              value={amount}
              onChange={setAmount}
              error={errors.amount}
              required
            />
            <Field id={fid('date')} label={t('common.date')} error={errors.entryDate}>
              <input
                id={fid('date')}
                type="date"
                max={today}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                aria-invalid={Boolean(errors.entryDate) || undefined}
                aria-describedby={describedBy(fid('date'), { error: Boolean(errors.entryDate) })}
                className={inputClass}
              />
            </Field>
          </div>
        </FormSection>
        <FormSection title={t('sections.extra')} headingId={fid('extra')}>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            <TextInput
              id={fid('reference')}
              label={tm('reference')}
              value={reference}
              onChange={setReference}
              error={errors.reference}
              maxLength={CAPITAL_LIMITS.reference}
            />
            <TextInput
              id={fid('note')}
              label={t('common.note')}
              value={note}
              onChange={setNote}
              error={errors.note}
              maxLength={CAPITAL_LIMITS.note}
            />
          </div>
        </FormSection>
      </FormPanel>

      <FormActions>
        <Button type="submit" size="lg" disabled={pending} aria-busy={pending}>
          {pending ? tc('saving') : tm('save')}
        </Button>
        <Button variant="secondary" size="lg" onClick={() => router.back()} disabled={pending}>
          {tc('cancel')}
        </Button>
      </FormActions>
    </FormCard>
  );
}
