'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { newIdempotencyKey } from '@/core/approvals/api';
import { useErrorMessage } from '@/core/api/field-errors';
import { businessToday } from '@/core/i18n/format';
import { MONEY_PATTERN, cleanMoneyInput } from '@/core/lib/money';
import { Button } from '@/core/ui/button';
import { FormActions, FormCard, FormPanel, FormSection } from '@/core/ui/form-layout';
import { FormSkeleton } from '@/core/ui/skeleton';
import { Field, describedBy, inputClass } from '@/core/ui/text-field';
import { MoneyInput, TextInput } from '../master-data/shared/fields';
import { FormError, LoadError } from '../master-data/shared/states';
import { useCreateCapitalEntry, useFundMethods } from './api';
import { InvestorPicker } from './investor-picker';
import { useMethodLabel } from './shared';
import { CAPITAL_KINDS, CAPITAL_LIMITS, type CapitalInput, type CapitalKind } from './types';
import { AccountField, useAccountChoice } from '../bank-accounts/account-field';

type Errors = Record<string, string | undefined>;

/**
 * Put money into this business, or take it out (`capital.manage`). Money is whole Taka, sent as
 * the string the owner typed (cleaned); every rule — the date, the method, whether the business
 * holds enough to pay a withdrawal — is jesan-api's, and its answer is shown by its stable code.
 */
export function CapitalEntryForm({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.capital');
  const tc = useTranslations('dealership.common');
  const ta = useTranslations('dealership.bankAccounts.field');
  const id = useId();
  const router = useRouter();
  const methodLabel = useMethodLabel();
  const errorMessage = useErrorMessage();
  const methods = useFundMethods(slug, businessId);
  const create = useCreateCapitalEntry(slug, businessId);
  const [idempotencyKey] = useState(newIdempotencyKey);
  const inFlight = useRef(false);
  const today = useMemo(() => businessToday(), []);

  const [investorId, setInvestorId] = useState('');
  const [kind, setKind] = useState<CapitalKind>('investment');
  const [date, setDate] = useState(today);
  const [method, setMethod] = useState('');
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const chosenMethod = method || methods.data[0] || '';
  const account = useAccountChoice(slug, businessId, chosenMethod);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;
    const found: Errors = {};
    if (!investorId) found.investorId = t('investors.picker.required');
    const clean = cleanMoneyInput(amount);
    if (!MONEY_PATTERN.test(clean) || !/[1-9]/.test(clean)) found.amount = t('amountInvalid');
    if (!chosenMethod) found.method = t('methodRequired');
    if (account.missing) found.accountId = ta('required');
    if (!date) found.entryDate = tc('required');
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;

    const input: CapitalInput = {
      investorId,
      kind,
      method: chosenMethod,
      amount: clean,
      entryDate: date,
    };
    if (account.accountId) input.accountId = account.accountId;
    if (reference.trim()) input.reference = reference.trim();
    if (note.trim()) input.note = note.trim();

    inFlight.current = true;
    try {
      const saved = await create.mutateAsync({ input, idempotencyKey });
      router.push(`/b/${encodeURIComponent(slug)}/capital/entries/${saved.id}?saved=created`);
    } catch (cause) {
      const split = errorMessage.split(cause, [
        'investorId',
        'kind',
        'method',
        'accountId',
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

  if (methods.isPending) return <FormSkeleton />;
  if (methods.isError)
    return <LoadError error={methods.error} onRetry={() => void methods.refetch()} />;
  const fid = (key: string) => `${id}-${key}`;
  const pending = create.isPending;

  return (
    <FormCard onSubmit={onSubmit}>
      <FormError message={formError} />

      <FormPanel>
        <FormSection title={t('sections.who')} headingId={fid('who')}>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            <InvestorPicker
              slug={slug}
              businessId={businessId}
              value={investorId}
              onChange={(picked) => setInvestorId(picked?.id ?? '')}
              error={errors.investorId}
            />
            <Field
              id={fid('kind')}
              label={t('entries.kind')}
              hint={t(`entries.kindHint.${kind}`)}
              error={errors.kind}
            >
              <select
                id={fid('kind')}
                value={kind}
                onChange={(e) => setKind(e.target.value as CapitalKind)}
                aria-invalid={Boolean(errors.kind) || undefined}
                aria-describedby={describedBy(fid('kind'), {
                  hint: true,
                  error: Boolean(errors.kind),
                })}
                className={inputClass}
              >
                {CAPITAL_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {t(`entries.kinds.${k}`)}
                  </option>
                ))}
              </select>
            </Field>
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
        <FormSection title={t('sections.money')} headingId={fid('money')}>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            <Field id={fid('method')} label={t('common.method')} error={errors.method}>
              <select
                id={fid('method')}
                value={chosenMethod}
                onChange={(e) => setMethod(e.target.value)}
                aria-invalid={Boolean(errors.method) || undefined}
                aria-describedby={describedBy(fid('method'), { error: Boolean(errors.method) })}
                className={inputClass}
              >
                {methods.data.map((m) => (
                  <option key={m} value={m}>
                    {methodLabel(m)}
                  </option>
                ))}
              </select>
            </Field>
            <AccountField id={fid('account')} choice={account} error={errors.accountId} />
            <MoneyInput
              id={fid('amount')}
              label={t('common.amount')}
              hint={t('amountHint')}
              value={amount}
              onChange={setAmount}
              error={errors.amount}
              required
            />
          </div>
        </FormSection>
        <FormSection title={t('sections.extra')} headingId={fid('extra')}>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            <TextInput
              id={fid('reference')}
              label={t('entries.reference')}
              hint={t('entries.referenceHint')}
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
          {pending ? tc('saving') : tc('save')}
        </Button>
        <Button variant="secondary" size="lg" onClick={() => router.back()} disabled={pending}>
          {tc('cancel')}
        </Button>
      </FormActions>
    </FormCard>
  );
}
