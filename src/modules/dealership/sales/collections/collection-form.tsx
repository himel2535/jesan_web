'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { newIdempotencyKey } from '@/core/approvals/api';
import { useErrorMessage } from '@/core/api/field-errors';
import { useCan } from '@/core/auth/can';
import { businessToday } from '@/core/i18n/format';
import { useFormat } from '@/core/i18n/use-format';
import { isQueuedRef, queuedEntryId, useQueuedRecords } from '@/core/offline/queued-records';
import { MONEY_PATTERN, cleanMoneyInput } from '@/core/lib/money';
import { Button } from '@/core/ui/button';
import { FormActions, FormCard, FormPanel, FormSection, formGrid3 } from '@/core/ui/form-layout';
import { MoneyInWords } from '@/core/ui/money-in-words';
import { Field, describedBy, inputClass } from '@/core/ui/text-field';
import { useCustomer } from '../../master-data/api';
import { Balance, useNameOf } from '../../master-data/shared/display';
import { TextInput } from '../../master-data/shared/fields';
import { FormError } from '../../master-data/shared/states';
import type { Customer } from '../../master-data/types';
import { useCollectionMethods, useCreateCollectionOffline, useOrders } from '../api';
import { FormSkeleton } from '../skeletons';
import { CustomerPicker, useMethodLabel, useWarmCustomerPicker } from '../shared';
import { SrField } from '../sr';
import { SALES_LIMITS, type CollectionInput } from '../types';
import { AccountField, useAccountChoice } from '../../bank-accounts/account-field';

type Errors = Record<string, string | undefined>;

/**
 * Take money from a customer (`collection.create`). An order can be named as a reference, but
 * money is never allocated to one (docs/API.md §11); collecting more than is due is allowed
 * and simply turns the balance into an advance. Inactive customers may still pay, so the
 * picker shows them too (step-5b decision 8).
 *
 * `customerId` locks the customer (no picker, no "change customer") — used when this form is
 * opened from the customer's own page. `onSaved`, if given, replaces the default navigation to
 * the new collection's detail page (e.g. a dialog just closes and shows a notice instead).
 */
export function CollectionForm({
  slug,
  businessId,
  customerId,
  onSaved,
}: {
  slug: string;
  businessId: string;
  customerId?: string;
  onSaved?: (message: string) => void;
}) {
  const t = useTranslations('dealership.sales.collections');
  const tc = useTranslations('dealership.sales.common');
  const ta = useTranslations('dealership.bankAccounts.field');
  const tf = useTranslations('dealership.sales.orders.form');
  const tplace = useTranslations('dealership.sales.place');
  const tcust = useTranslations('dealership.customers');
  const params = useSearchParams();
  const id = useId();
  const router = useRouter();
  const nameOf = useNameOf();
  const methodLabel = useMethodLabel();
  const errorMessage = useErrorMessage();
  const canSeeDue = useCan('customer.due.view');
  const presetCustomerId = customerId ?? params.get('customerId') ?? '';
  const presetOrderId = params.get('orderId') ?? '';
  const preset = useCustomer(slug, businessId, presetCustomerId, Boolean(presetCustomerId));
  const methods = useCollectionMethods(slug, businessId);
  const create = useCreateCollectionOffline(slug, businessId);
  const toffline = useTranslations('offline');
  // The picker sits behind the skeleton gate below; start its list now, in this wave.
  useWarmCustomerPicker(slug, businessId, 'all');
  const [idempotencyKey] = useState(newIdempotencyKey);
  const inFlight = useRef(false);
  const today = useMemo(() => businessToday(), []);

  const [picked, setPicked] = useState<Customer | null>(null);
  const [date, setDate] = useState(today);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('');
  const [orderId, setOrderId] = useState(presetOrderId);
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [srId, setSrId] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const customer = picked ?? (presetCustomerId ? (preset.data ?? null) : null);
  // Only this customer's open orders can be named, and only once one is chosen.
  const orders = useOrders(
    slug,
    businessId,
    { customerId: customer?.id, status: 'open', page: 1 },
    Boolean(customer),
  );
  // Orders made on this device that have not reached the server yet can be named too: the
  // collection then waits for its order and carries the real id (core/offline/sync-engine.ts).
  const { money } = useFormat();
  const queuedOrders = useQueuedRecords(
    'order',
    businessId,
    (body) => (body as { customerId?: string } | null)?.customerId === customer?.id,
    Boolean(customer),
  );
  const chosenMethod = method;
  const account = useAccountChoice(slug, businessId, chosenMethod);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;
    const found: Errors = {};
    if (!customer) found.customerId = tf('customerRequired');
    const clean = cleanMoneyInput(amount);
    if (!MONEY_PATTERN.test(clean) || !/[1-9]/.test(clean)) found.amount = t('amountInvalid');
    if (!chosenMethod) found.method = t('methodRequired');
    if (account.missing) found.accountId = ta('required');
    if (!date) found.collectionDate = tc('required');
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;

    const input: CollectionInput = {
      customerId: customer!.id,
      method: chosenMethod,
      amount: clean,
      collectionDate: date,
    };
    if (account.accountId) input.accountId = account.accountId;
    // A queued order has no server id yet: the field holds its outbox handle until it is sent.
    const dependsOn = isQueuedRef(orderId) ? queuedEntryId(orderId) : undefined;
    if (orderId) input.orderId = orderId;
    if (reference.trim()) input.reference = reference.trim();
    if (note.trim()) input.note = note.trim();
    if (srId) input.srId = srId;

    inFlight.current = true;
    try {
      const result = await create.mutateAsync({
        input,
        idempotencyKey,
        summary: { party: nameOf(customer!), amount: clean },
        dependsOn,
      });
      if (result.queued) {
        if (onSaved) onSaved(toffline('queuedToast'));
        else router.push(`/b/${encodeURIComponent(slug)}/collections?saved=queued`);
      } else if (onSaved) onSaved(t('form.created'));
      else {
        router.push(
          `/b/${encodeURIComponent(slug)}/collections/${result.response!.id}?saved=created`,
        );
      }
    } catch (cause) {
      const split = errorMessage.split(cause, [
        'customerId',
        'orderId',
        'method',
        'accountId',
        'amount',
        'collectionDate',
        'reference',
        'note',
        'srId',
      ]);
      setErrors(split.fields);
      setFormError(split.form);
      inFlight.current = false;
    }
  };

  if (methods.isPending || (presetCustomerId && preset.isPending)) return <FormSkeleton />;
  const fid = (key: string) => `${id}-${key}`;
  const pending = create.isPending;

  return (
    <FormCard onSubmit={onSubmit}>
      <FormError message={formError} />

      <FormPanel>
        <FormSection title={tc('customer')} headingId={fid('customer-heading')}>
          {customer ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="font-medium">
                <span className="font-mono text-xs text-fg-muted">{customer.code}</span>{' '}
                {nameOf(customer)}
              </p>
              {customerId ? null : (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setPicked(null);
                    setOrderId('');
                    router.replace(`/b/${encodeURIComponent(slug)}/collections/new`);
                  }}
                  disabled={pending}
                >
                  {tf('changeCustomer')}
                </Button>
              )}
            </div>
          ) : (
            <div>
              {/* Inactive customers may still pay off an older order (API §11). */}
              <CustomerPicker
                slug={slug}
                businessId={businessId}
                label={tc('customer')}
                active="all"
                onPick={(c) => {
                  setPicked(c);
                  setErrors((e) => ({ ...e, customerId: undefined }));
                }}
              />
            </div>
          )}
          {errors.customerId ? (
            <p className="text-sm font-medium text-danger" role="alert">
              {errors.customerId}
            </p>
          ) : null}
          {customer && canSeeDue && customer.currentBalance !== undefined ? (
            <p className="text-sm text-fg-muted">
              {tcust('currentBalance')}: <Balance value={customer.currentBalance} />
            </p>
          ) : null}
        </FormSection>

        <FormSection>
          <div className={formGrid3}>
            <Field
              id={fid('amount')}
              label={tc('amount')}
              hint={t('advance')}
              error={errors.amount}
            >
              <input
                id={fid('amount')}
                inputMode="numeric"
                autoComplete="off"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                aria-invalid={Boolean(errors.amount) || undefined}
                aria-describedby={describedBy(fid('amount'), {
                  hint: true,
                  error: Boolean(errors.amount),
                })}
                className={inputClass}
              />
              <MoneyInWords value={amount} />
            </Field>
            <Field id={fid('method')} label={t('method')} error={errors.method}>
              <select
                id={fid('method')}
                value={chosenMethod}
                onChange={(e) => setMethod(e.target.value)}
                aria-invalid={Boolean(errors.method) || undefined}
                aria-describedby={errors.method ? `${fid('method')}-error` : undefined}
                className={inputClass}
              >
                <option value="">{t('methodChoose')}</option>
                {(methods.data ?? []).map((m) => (
                  <option key={m} value={m}>
                    {methodLabel(m)}
                  </option>
                ))}
              </select>
            </Field>
            <AccountField id={fid('account')} choice={account} error={errors.accountId} />
            <Field id={fid('date')} label={t('collectionDate')} error={errors.collectionDate}>
              <input
                id={fid('date')}
                type="date"
                max={today}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                aria-invalid={Boolean(errors.collectionDate) || undefined}
                aria-describedby={describedBy(fid('date'), {
                  error: Boolean(errors.collectionDate),
                })}
                className={inputClass}
              />
            </Field>
            <Field
              id={fid('order')}
              label={t('againstOrder')}
              hint={t('againstOrderHint')}
              error={errors.orderId}
            >
              <select
                id={fid('order')}
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                disabled={!customer}
                aria-describedby={describedBy(fid('order'), {
                  hint: true,
                  error: Boolean(errors.orderId),
                })}
                className={inputClass}
              >
                <option value="">{t('againstOrderNone')}</option>
                {(orders.data?.items ?? []).map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.code}
                  </option>
                ))}
                {queuedOrders.map((q) => (
                  <option key={q.ref} value={q.ref}>
                    {t('againstOrderQueued', {
                      amount: q.summary?.amount ? money(q.summary.amount) : '—',
                    })}
                  </option>
                ))}
              </select>
            </Field>
            <TextInput
              id={fid('reference')}
              label={t('reference')}
              hint={t('referenceHint')}
              value={reference}
              onChange={setReference}
              error={errors.reference}
              maxLength={SALES_LIMITS.reference}
            />
            <TextInput
              id={fid('note')}
              label={tc('note')}
              value={note}
              onChange={setNote}
              error={errors.note}
              maxLength={SALES_LIMITS.note}
            />
            <SrField
              slug={slug}
              businessId={businessId}
              id={fid('sr')}
              value={srId}
              onChange={(value) => {
                setSrId(value);
                setErrors((e) => ({ ...e, srId: undefined }));
              }}
              error={errors.srId}
              hint={tplace('collectionSrHint')}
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
