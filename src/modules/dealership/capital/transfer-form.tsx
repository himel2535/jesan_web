'use client';

import { ArrowLeftRight } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { newIdempotencyKey } from '@/core/approvals/api';
import { useErrorMessage } from '@/core/api/field-errors';
import { useSession } from '@/core/auth/session-context';
import { businessToday } from '@/core/i18n/format';
import { useFormat } from '@/core/i18n/use-format';
import { MONEY_PATTERN, absoluteMoney, cleanMoneyInput, isNegativeMoney } from '@/core/lib/money';
import { Button } from '@/core/ui/button';
import { EmptyState } from '@/core/ui/empty-state';
import { FormActions, FormCard, FormPanel, FormSection } from '@/core/ui/form-layout';
import { FormSkeleton } from '@/core/ui/skeleton';
import { Field, describedBy, inputClass } from '@/core/ui/text-field';
import { useNameOf } from '../master-data/shared/display';
import { MoneyInput, TextInput } from '../master-data/shared/fields';
import { FormError, LoadError } from '../master-data/shared/states';
import { useCreateFundTransfer, useFundMethods, useInterBusiness } from './api';
import { useMethodLabel } from './shared';
import { CAPITAL_LIMITS, TRANSFER_KINDS, type TransferInput, type TransferKind } from './types';
import { AccountField, useAccountChoice } from '../bank-accounts/account-field';

type Errors = Record<string, string | undefined>;

/**
 * Send money from THIS business to another one of the owner's (`capital.manage` here and there).
 * The receiver list is the businesses where the session grants `capital.manage`, which is the
 * rule jesan-api enforces; it still decides, and answers by stable code (a business the owner
 * cannot enter looks the same as one that does not exist).
 */
export function TransferForm({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.capital');
  const tc = useTranslations('dealership.common');
  const ta = useTranslations('dealership.bankAccounts.field');
  const id = useId();
  const router = useRouter();
  const format = useFormat();
  const nameOf = useNameOf();
  const methodLabel = useMethodLabel();
  const errorMessage = useErrorMessage();
  const { businesses } = useSession();
  const methods = useFundMethods(slug, businessId);
  const inter = useInterBusiness(slug, businessId);
  const create = useCreateFundTransfer(slug, businessId);
  const [idempotencyKey] = useState(newIdempotencyKey);
  const inFlight = useRef(false);
  const today = useMemo(() => businessToday(), []);

  const targets = useMemo(
    () => businesses.filter((b) => b.slug !== slug && b.permissions.includes('capital.manage')),
    [businesses, slug],
  );

  const [to, setTo] = useState('');
  const [kind, setKind] = useState<TransferKind>('loan');
  const [date, setDate] = useState(today);
  const [method, setMethod] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const chosenTo = to || targets[0]?.slug || '';
  const chosenMethod = method || methods.data[0] || '';
  const account = useAccountChoice(slug, businessId, chosenMethod);
  const receiver = targets.find((b) => b.slug === chosenTo);
  const toAccount = useAccountChoice(chosenTo, receiver?.id ?? '', chosenMethod, {
    enabled: Boolean(receiver),
  });

  // For a repayment: what this business owes the receiver now (a negative inter-business net).
  const owed = useMemo(() => {
    const line = inter.data?.items.find((item) => item.counterpart.slug === chosenTo);
    return line && isNegativeMoney(line.net) ? absoluteMoney(line.net) : null;
  }, [inter.data, chosenTo]);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;
    const found: Errors = {};
    const clean = cleanMoneyInput(amount);
    if (!chosenTo) found.toBusinessSlug = t('transfers.toRequired');
    if (!MONEY_PATTERN.test(clean) || !/[1-9]/.test(clean)) found.amount = t('amountInvalid');
    if (!chosenMethod) found.method = t('methodRequired');
    if (account.missing) found.accountId = ta('required');
    if (toAccount.missing) found.toAccountId = ta('required');
    if (!date) found.entryDate = tc('required');
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;

    const input: TransferInput = {
      toBusinessSlug: chosenTo,
      kind,
      method: chosenMethod,
      amount: clean,
      entryDate: date,
    };
    if (account.accountId) input.accountId = account.accountId;
    if (toAccount.accountId) input.toAccountId = toAccount.accountId;
    if (note.trim()) input.note = note.trim();

    inFlight.current = true;
    try {
      const saved = await create.mutateAsync({ input, idempotencyKey });
      router.push(`/b/${encodeURIComponent(slug)}/capital/transfers/${saved.id}?saved=created`);
    } catch (cause) {
      const split = errorMessage.split(cause, [
        'toBusinessSlug',
        'kind',
        'method',
        'accountId',
        'toAccountId',
        'amount',
        'entryDate',
        'note',
      ]);
      setErrors(split.fields);
      setFormError(split.form);
      inFlight.current = false;
    }
  };

  if (methods.isPending || inter.isPending) return <FormSkeleton />;
  if (methods.isError)
    return <LoadError error={methods.error} onRetry={() => void methods.refetch()} />;
  if (targets.length === 0) {
    return (
      <EmptyState
        icon={ArrowLeftRight}
        title={t('transfers.noTargetTitle')}
        description={t('transfers.noTargetDescription')}
      />
    );
  }
  const fid = (key: string) => `${id}-${key}`;
  const pending = create.isPending;

  return (
    <FormCard onSubmit={onSubmit}>
      <FormError message={formError} />

      <FormPanel>
        <FormSection title={t('sections.where')} headingId={fid('where')}>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            <Field id={fid('to')} label={t('transfers.to')} error={errors.toBusinessSlug}>
              <select
                id={fid('to')}
                value={chosenTo}
                onChange={(e) => setTo(e.target.value)}
                aria-invalid={Boolean(errors.toBusinessSlug) || undefined}
                aria-describedby={describedBy(fid('to'), {
                  error: Boolean(errors.toBusinessSlug),
                })}
                className={inputClass}
              >
                {targets.map((b) => (
                  <option key={b.slug} value={b.slug}>
                    {nameOf(b)}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              id={fid('kind')}
              label={t('transfers.kind')}
              hint={
                kind === 'repayment' && owed
                  ? t('transfers.kindHint.repaymentOwed', { amount: format.money(owed) })
                  : t(`transfers.kindHint.${kind}`)
              }
              error={errors.kind}
            >
              <select
                id={fid('kind')}
                value={kind}
                onChange={(e) => setKind(e.target.value as TransferKind)}
                aria-invalid={Boolean(errors.kind) || undefined}
                aria-describedby={describedBy(fid('kind'), {
                  hint: true,
                  error: Boolean(errors.kind),
                })}
                className={inputClass}
              >
                {TRANSFER_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {t(`transfers.kinds.${k}`)}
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
            <AccountField
              id={fid('account')}
              choice={account}
              label={ta('from')}
              error={errors.accountId}
            />
            <AccountField
              id={fid('toAccount')}
              choice={toAccount}
              label={ta('to')}
              error={errors.toAccountId}
            />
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
          {pending ? tc('saving') : t('transfers.send')}
        </Button>
        <Button variant="secondary" size="lg" onClick={() => router.back()} disabled={pending}>
          {tc('cancel')}
        </Button>
      </FormActions>
    </FormCard>
  );
}
