'use client';

import { PackageX } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { newIdempotencyKey } from '@/core/approvals/api';
import { useErrorMessage } from '@/core/api/field-errors';
import { localizedName } from '@/core/auth/types';
import { businessToday } from '@/core/i18n/format';
import { useFormat } from '@/core/i18n/use-format';
import { cleanQuantityInput, isPositiveQuantity, sumQuantity } from '@/core/lib/quantity';
import { Button } from '@/core/ui/button';
import { EmptyState } from '@/core/ui/empty-state';
import { FormActions, FormCard, FormPanel, FormSection, formGrid } from '@/core/ui/form-layout';
import { Field, describedBy, inputClass } from '@/core/ui/text-field';
import { useUnits } from '../../master-data/api';
import { useNameOf } from '../../master-data/shared/display';
import { TextInput } from '../../master-data/shared/fields';
import { FormError, FormSkeleton, LoadError } from '../../master-data/shared/states';
import { useCreatePurchaseReturn, usePurchase } from '../api';
import { PURCHASE_LIMITS, type PurchaseReturnInput } from '../types';

type Errors = Record<string, string | undefined>;

export function PurchaseReturnForm({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.purchases.purchaseReturns');
  const tf = useTranslations('dealership.purchases.purchaseReturns.form');
  const tp = useTranslations('dealership.purchases');
  const tcom = useTranslations('dealership.common');
  const format = useFormat();
  const nameOf = useNameOf();
  const locale = useLocale();
  const router = useRouter();
  const id = useId();
  const purchaseId = useSearchParams().get('purchaseId') ?? '';
  const errorMessage = useErrorMessage();
  const units = useUnits(slug, businessId);
  const purchase = usePurchase(slug, businessId, purchaseId);
  const create = useCreatePurchaseReturn(slug, businessId);
  const [idempotencyKey] = useState(newIdempotencyKey);
  const inFlight = useRef(false);
  const today = useMemo(() => businessToday(), []);

  const [date, setDate] = useState(today);
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);

  if (!purchaseId) {
    return (
      <EmptyState icon={PackageX} title={t('newTitle')} description={tf('purchaseRequired')} />
    );
  }

  if (purchase.isPending || units.isPending) return <FormSkeleton />;
  if (purchase.isError)
    return <LoadError error={purchase.error} onRetry={() => void purchase.refetch()} />;

  const p = purchase.data;
  const base = `/b/${encodeURIComponent(slug)}`;

  const unitOf = (key: string) => units.data?.items.find((u) => u.key === key);
  const decimalsOf = (key: string) => unitOf(key)?.decimals ?? 0;
  const unitName = (key: string) => {
    const unit = unitOf(key);
    return unit ? localizedName(unit, locale) : key;
  };

  const returnable = p.items.filter((i) => {
    const returned = Number(i.returnedQuantity ?? '0');
    const qty = Number(i.quantity);
    return qty > returned;
  });

  if (returnable.length === 0) {
    return <EmptyState icon={PackageX} title={t('newTitle')} description={tf('nothingLeft')} />;
  }

  const typed = returnable
    .map((i) => ({ item: i, value: cleanQuantityInput(quantities[i.id] ?? '') }))
    .filter((l) => l.value !== '');
  const totalQuantity = typed.every((l) =>
    isPositiveQuantity(l.value, decimalsOf(l.item.product.unitKey)),
  )
    ? sumQuantity(typed.map((l) => l.value))
    : null;

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;
    const found: Errors = {};

    if (!date) found.returnDate = tcom('required');

    const lines = returnable
      .map((i) => ({
        purchaseItemId: i.id,
        quantity: cleanQuantityInput(quantities[i.id] ?? ''),
        decimals: decimalsOf(i.product.unitKey),
      }))
      .filter((l) => l.quantity !== '');

    if (lines.length === 0) {
      setFormError(tf('noLines'));
      return;
    }

    for (const line of lines) {
      if (!isPositiveQuantity(line.quantity, line.decimals)) {
        found[`items.${line.purchaseItemId}.quantity`] = tp('form.quantityInvalid');
      }
    }

    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;

    const input: PurchaseReturnInput = {
      purchaseId,
      returnDate: date !== today ? date : undefined,
      note: note.trim() || undefined,
      items: lines.map((l) => ({ purchaseItemId: l.purchaseItemId, quantity: l.quantity })),
    };

    inFlight.current = true;
    try {
      const result = await create.mutateAsync({ input, idempotencyKey });
      router.push(`${base}/purchase-returns/${result.id}?saved=created`);
    } catch (cause) {
      const fieldKeys = ['returnDate', 'note', ...returnable.map((i) => `items.${i.id}.quantity`)];
      const split = errorMessage.split(cause, fieldKeys);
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
                maxLength={PURCHASE_LIMITS.note}
              />
            </div>
          </FormSection>
        </FormCard>

        <FormCard>
          <FormSection>
            <p className="text-sm text-fg-muted">{tf('intro')}</p>
            <ul className="space-y-1.5">
              {returnable.map((item) => {
                const key = `items.${item.id}.quantity`;
                const remaining = Number(item.quantity) - Number(item.returnedQuantity ?? '0');
                return (
                  <li key={item.id} className="space-y-2 rounded-lg border border-border p-1.5">
                    <p className="text-sm font-medium">{nameOf(item.product)}</p>
                    <p className="text-xs text-[var(--dash-fg-muted)]">
                      {tf('remaining')}: {format.quantity(String(remaining))}{' '}
                      {unitName(item.product.unitKey)}
                    </p>
                    <Field
                      id={fid(`q-${item.id}`)}
                      label={`${tp('form.quantity')} (${unitName(item.product.unitKey)})`}
                      error={errors[key]}
                    >
                      <input
                        id={fid(`q-${item.id}`)}
                        inputMode={decimalsOf(item.product.unitKey) > 0 ? 'decimal' : 'numeric'}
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
