'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState, type FormEvent } from 'react';
import { newIdempotencyKey } from '@/core/approvals/api';
import { useErrorMessage } from '@/core/api/field-errors';
import { useCan } from '@/core/auth/can';
import { businessToday } from '@/core/i18n/format';
import { MONEY_PATTERN, cleanMoneyInput } from '@/core/lib/money';
import { Button } from '@/core/ui/button';
import { FormActions, FormCard, FormPanel, FormSection } from '@/core/ui/form-layout';
import { MoneyInWords } from '@/core/ui/money-in-words';
import { Field, describedBy, inputClass } from '@/core/ui/text-field';
import { useSupplier } from '../master-data/api';
import { Balance, useNameOf } from '../master-data/shared/display';
import { TextInput } from '../master-data/shared/fields';
import { FormError } from '../master-data/shared/states';
import { useCreateSupplierPayment, useSupplierPaymentMethods } from './api';
import { useSupplierMethodLabel } from './shared';
import { SUPPLIER_PAYMENT_LIMITS, type SupplierPaymentInput } from './types';

type Errors = Record<string, string | undefined>;

/**
 * Pay a supplier back (`supplier.payment.create`), the purchase side of `CollectionForm`.
 * `purchaseId` is a reference only, never an allocation; paying more than is due is allowed
 * and simply turns the balance into an advance.
 *
 * `supplierId` locks the supplier (no picker) — used when opened from the supplier's own page.
 * `onSaved`, if given, replaces the default navigation (e.g. a dialog just closes).
 */
export function SupplierPaymentForm({
  slug,
  businessId,
  supplierId,
  onSaved,
}: {
  slug: string;
  businessId: string;
  supplierId: string;
  onSaved?: (message: string) => void;
}) {
  const t = useTranslations('dealership.purchases.payments');
  const tc = useTranslations('dealership.sales.common');
  const tsup = useTranslations('dealership.suppliers');
  const params = useSearchParams();
  const id = useId();
  const router = useRouter();
  const nameOf = useNameOf();
  const methodLabel = useSupplierMethodLabel();
  const errorMessage = useErrorMessage();
  const canSeeDue = useCan('supplier.due.view');
  const supplier = useSupplier(slug, businessId, supplierId);
  const methods = useSupplierPaymentMethods(slug, businessId);
  const create = useCreateSupplierPayment(slug, businessId);
  const [idempotencyKey] = useState(newIdempotencyKey);
  const inFlight = useRef(false);
  const today = businessToday();

  const [date, setDate] = useState(today);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('');
  const purchaseId = params.get('purchaseId') ?? '';
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const chosenMethod = method;

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;
    const found: Errors = {};
    const clean = cleanMoneyInput(amount);
    if (!MONEY_PATTERN.test(clean) || !/[1-9]/.test(clean)) found.amount = t('amountInvalid');
    if (!chosenMethod) found.method = t('methodRequired');
    if (!date) found.paymentDate = tc('required');
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;

    const input: SupplierPaymentInput = {
      supplierId,
      method: chosenMethod,
      amount: clean,
      paymentDate: date,
    };
    if (purchaseId.trim()) input.purchaseId = purchaseId.trim();
    if (reference.trim()) input.reference = reference.trim();
    if (note.trim()) input.note = note.trim();

    inFlight.current = true;
    try {
      const saved = await create.mutateAsync({ input, idempotencyKey });
      if (onSaved) onSaved(t('created'));
      else
        router.push(`/b/${encodeURIComponent(slug)}/supplier-payments/${saved.id}?saved=created`);
    } catch (cause) {
      const split = errorMessage.split(cause, [
        'supplierId',
        'purchaseId',
        'method',
        'amount',
        'paymentDate',
        'reference',
        'note',
      ]);
      setErrors(split.fields);
      setFormError(split.form);
      inFlight.current = false;
    }
  };

  if (supplier.isPending || methods.isPending) return null;
  const fid = (key: string) => `${id}-${key}`;
  const pending = create.isPending;

  return (
    <FormCard onSubmit={onSubmit}>
      <FormError message={formError} />
      <FormPanel>
        <FormSection title={tc('customer')} headingId={fid('supplier-heading')}>
          {supplier.data ? (
            <p className="font-medium">
              <span className="font-mono text-xs text-fg-muted">{supplier.data.code}</span>{' '}
              {nameOf(supplier.data)}
            </p>
          ) : null}
          {supplier.data && canSeeDue && supplier.data.currentBalance !== undefined ? (
            <p className="text-sm text-fg-muted">
              {tsup('currentBalance')}: <Balance value={supplier.data.currentBalance} />
            </p>
          ) : null}
        </FormSection>

        <FormSection>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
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
            <Field id={fid('date')} label={t('paymentDate')} error={errors.paymentDate}>
              <input
                id={fid('date')}
                type="date"
                max={today}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                aria-invalid={Boolean(errors.paymentDate) || undefined}
                aria-describedby={describedBy(fid('date'), {
                  error: Boolean(errors.paymentDate),
                })}
                className={inputClass}
              />
            </Field>
            <TextInput
              id={fid('reference')}
              label={t('reference')}
              hint={t('referenceHint')}
              value={reference}
              onChange={setReference}
              error={errors.reference}
              maxLength={SUPPLIER_PAYMENT_LIMITS.reference}
            />
            <TextInput
              id={fid('note')}
              label={tc('note')}
              value={note}
              onChange={setNote}
              error={errors.note}
              maxLength={SUPPLIER_PAYMENT_LIMITS.note}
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
