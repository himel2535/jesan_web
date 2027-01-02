'use client';

import { PackageX } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { newIdempotencyKey } from '@/core/approvals/api';
import { useErrorMessage } from '@/core/api/field-errors';
import { businessToday } from '@/core/i18n/format';
import { useFormat } from '@/core/i18n/use-format';
import {
  cleanQuantityInput,
  isPositiveQuantity,
  subtractQuantity,
  sumQuantity,
} from '@/core/lib/quantity';
import { Button } from '@/core/ui/button';
import { EmptyState } from '@/core/ui/empty-state';
import { FormActions, FormCard, FormPanel, FormSection, formGrid } from '@/core/ui/form-layout';
import { Field, describedBy, inputClass } from '@/core/ui/text-field';
import { useNameOf } from '../../master-data/shared/display';
import { TextInput } from '../../master-data/shared/fields';
import { FormError, FormSkeleton, LoadError } from '../../master-data/shared/states';
import { useCreateSalesReturn, useDelivery } from '../api';
import { ProductName, useSalesErrorMessage, useUnitInfo } from '../shared';
import { SALES_LIMITS, type SalesReturnInput } from '../types';

type Errors = Record<string, string | undefined>;

export function SalesReturnForm({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.sales.salesReturns');
  const tf = useTranslations('dealership.sales.salesReturns.form');
  const tc = useTranslations('dealership.sales.common');
  const tcom = useTranslations('dealership.common');
  const format = useFormat();
  const nameOf = useNameOf();
  const router = useRouter();
  const id = useId();
  const deliveryId = useSearchParams().get('deliveryId') ?? '';
  const errorMessage = useErrorMessage();
  const salesError = useSalesErrorMessage();
  const units = useUnitInfo(slug, businessId);
  const delivery = useDelivery(slug, businessId, deliveryId);
  const create = useCreateSalesReturn(slug, businessId);
  const [idempotencyKey] = useState(newIdempotencyKey);
  const inFlight = useRef(false);
  const today = useMemo(() => businessToday(), []);

  const [date, setDate] = useState(today);
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);

  if (!deliveryId) {
    return (
      <EmptyState icon={PackageX} title={t('newTitle')} description={tf('deliveryRequired')} />
    );
  }

  if (delivery.isPending || units.isPending) return <FormSkeleton />;
  if (delivery.isError)
    return <LoadError error={delivery.error} onRetry={() => void delivery.refetch()} />;

  const d = delivery.data;
  const base = `/b/${encodeURIComponent(slug)}`;

  const typed = d.items
    .map((i) => ({ item: i, value: cleanQuantityInput(quantities[i.id] ?? '') }))
    .filter((l) => l.value !== '');
  const totalQuantity = typed.every((l) =>
    isPositiveQuantity(l.value, units.decimalsOf(l.item.product.unitKey)),
  )
    ? sumQuantity(typed.map((l) => l.value))
    : null;

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;
    const found: Errors = {};

    if (!date) found.returnDate = tcom('required');

    const lines = d.items
      .map((i) => ({
        deliveryItemId: i.id,
        quantity: cleanQuantityInput(quantities[i.id] ?? ''),
        decimals: units.decimalsOf(i.product.unitKey),
      }))
      .filter((l) => l.quantity !== '');

    if (lines.length === 0) {
      setFormError(tf('noLines'));
      return;
    }

    for (const line of lines) {
      if (!isPositiveQuantity(line.quantity, line.decimals)) {
        found[`items.${line.deliveryItemId}.quantity`] = tc('quantityInvalid');
      }
    }

    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;

    const input: SalesReturnInput = {
      deliveryId,
      returnDate: date !== today ? date : undefined,
      note: note.trim() || undefined,
      items: lines.map((l) => ({ deliveryItemId: l.deliveryItemId, quantity: l.quantity })),
    };

    inFlight.current = true;
    try {
      const result = await create.mutateAsync({ input, idempotencyKey });
      router.push(`${base}/sales-returns/${result.id}?saved=created`);
    } catch (cause) {
      const fieldKeys = ['returnDate', 'note', ...d.items.map((i) => `items.${i.id}.quantity`)];
      const split = errorMessage.split(cause, fieldKeys);
      const detailed = salesError(cause);
      if (detailed) {
        for (const key of Object.keys(split.fields)) split.fields[key] = detailed;
        if (Object.keys(split.fields).length === 0) split.form = detailed;
      }
      setErrors(split.fields);
      setFormError(split.form);
    } finally {
      inFlight.current = false;
    }
  };

  const fid = (key: string) => `${id}-${key}`;

  return (
    <form noValidate onSubmit={onSubmit}>
      <FormPanel>
        <FormError message={formError} />
        <FormCard>
          <FormSection>
            <div className={formGrid}>
              <Field id={fid('date')} label={t('returnDate')} error={errors.returnDate}>
                <input
                  id={fid('date')}
                  type="date"
                  max={today}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  aria-invalid={Boolean(errors.returnDate) || undefined}
                  aria-describedby={describedBy(fid('date'), { error: Boolean(errors.returnDate) })}
                  className={inputClass}
                />
              </Field>
              <TextInput
                id={fid('note')}
                label={t('note')}
                value={note}
                onChange={setNote}
                error={errors.note}
                maxLength={SALES_LIMITS.note}
              />
            </div>
          </FormSection>
        </FormCard>

        <FormCard>
          <FormSection>
            <p className="text-sm text-fg-muted">{tf('intro')}</p>
            <ul className="space-y-1.5">
              {d.items.map((item) => {
                const key = `items.${item.id}.quantity`;
                const remaining = subtractQuantity(item.quantity, item.returnedQuantity) ?? '0';
                return (
                  <li key={item.id} className="space-y-2 rounded-lg border border-border p-1.5">
                    <p className="text-sm font-medium">
                      <ProductName product={item.product} name={nameOf(item.product)} />
                    </p>
                    <p className="text-xs text-[var(--dash-fg-muted)]">
                      {tf('remaining')}: {format.quantity(remaining)}{' '}
                      {units.nameOf(item.product.unitKey)}
                    </p>
                    <Field
                      id={fid(`q-${item.id}`)}
                      label={tc('quantityWithUnit', { unit: units.nameOf(item.product.unitKey) })}
                      error={errors[key]}
                    >
                      <input
                        id={fid(`q-${item.id}`)}
                        inputMode={
                          units.decimalsOf(item.product.unitKey) > 0 ? 'decimal' : 'numeric'
                        }
                        autoComplete="off"
                        value={quantities[item.id] ?? ''}
                        onChange={(e) =>
                          setQuantities((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        aria-invalid={Boolean(errors[key]) || undefined}
                        aria-describedby={errors[key] ? `${fid(`q-${item.id}`)}-error` : undefined}
                        className={inputClass}
                      />
                    </Field>
                  </li>
                );
              })}
            </ul>
            {totalQuantity ? (
              <p className="text-sm font-medium">
                {t('totalQuantity')}: {format.quantity(totalQuantity)}
              </p>
            ) : null}
          </FormSection>
        </FormCard>

        <FormActions>
          <Button variant="secondary" onClick={() => router.back()} disabled={create.isPending}>
            {tcom('cancel')}
          </Button>
          <Button type="submit" disabled={create.isPending} aria-busy={create.isPending}>
            {create.isPending ? tcom('saving') : tcom('save')}
          </Button>
        </FormActions>
      </FormPanel>
    </form>
  );
}
