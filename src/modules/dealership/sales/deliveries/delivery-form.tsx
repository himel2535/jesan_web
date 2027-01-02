'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { newIdempotencyKey } from '@/core/approvals/api';
import { useErrorMessage } from '@/core/api/field-errors';
import { useCan } from '@/core/auth/can';
import { businessToday } from '@/core/i18n/format';
import { useFormat } from '@/core/i18n/use-format';
import { MONEY_PATTERN, cleanMoneyInput } from '@/core/lib/money';
import { cleanQuantityInput, isPositiveQuantity, sumQuantity } from '@/core/lib/quantity';
import { Button } from '@/core/ui/button';
import {
  FormActions,
  FormCard,
  FormPanel,
  FormSection,
  formGrid,
  formGrid3,
} from '@/core/ui/form-layout';
import { EmptyState } from '@/core/ui/empty-state';
import { MoneyInWords } from '@/core/ui/money-in-words';
import { Field, describedBy, inputClass } from '@/core/ui/text-field';
import { useNameOf } from '../../master-data/shared/display';
import { TextInput } from '../../master-data/shared/fields';
import { FormError, LoadError } from '../../master-data/shared/states';
import { isQueuedRef, queuedEntryId } from '@/core/offline/queued-records';
import { useCollectionMethods, useCreateDeliveryOffline, useOrder } from '../api';
import { useQueuedOrder } from '../queued-order';
import { FormSkeleton } from '../skeletons';
import { ProductName, useMethodLabel, useSalesErrorMessage, useUnitInfo } from '../shared';
import { SALES_LIMITS, type DeliveryInput } from '../types';
import { PackageX } from 'lucide-react';
import { AccountField, useAccountChoice } from '../../bank-accounts/account-field';

type Errors = Record<string, string | undefined>;

/**
 * Deliver against one order (`delivery.create`). Part of an order may go out: a line left
 * empty delivers nothing of it, and what is left is shown on every line. Stock, credit-limit
 * and "more than is left" errors land under the line that caused them, with the real numbers
 * the API sent.
 */
export function DeliveryForm({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.sales.deliveries');
  const tf = useTranslations('dealership.sales.deliveries.form');
  const tc = useTranslations('dealership.sales.common');
  const ta = useTranslations('dealership.bankAccounts.field');
  const to = useTranslations('dealership.sales.orders');
  const format = useFormat();
  const nameOf = useNameOf();
  const router = useRouter();
  const id = useId();
  const orderId = useSearchParams().get('orderId') ?? '';
  const errorMessage = useErrorMessage();
  const salesError = useSalesErrorMessage();
  const units = useUnitInfo(slug, businessId);
  // An order made on this device and not yet sent is delivered against from the outbox.
  const queued = isQueuedRef(orderId);
  const queuedOrder = useQueuedOrder(businessId, orderId, queued, tf('queuedOrderCode'));
  const realOrder = useOrder(slug, businessId, orderId);
  const order = queued ? queuedOrder : realOrder;
  const create = useCreateDeliveryOffline(slug, businessId);
  // The fare taken at the door is a collection: only for those who may take one.
  const canTakeFare = useCan('collection.create');
  const methods = useCollectionMethods(slug, businessId, canTakeFare);
  const methodLabel = useMethodLabel();
  const [idempotencyKey] = useState(newIdempotencyKey);
  const inFlight = useRef(false);
  const today = useMemo(() => businessToday(), []);

  const [date, setDate] = useState(today);
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [transport, setTransport] = useState('');
  const [freight, setFreight] = useState('');
  const [freightMethod, setFreightMethod] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const chosenMethod = freightMethod;
  const account = useAccountChoice(slug, businessId, chosenMethod, { enabled: canTakeFare });

  if (!orderId) {
    return <EmptyState icon={PackageX} title={t('newTitle')} description={tf('orderRequired')} />;
  }

  if (order.isPending || units.isPending) return <FormSkeleton />;
  if (order.isError) return <LoadError error={order.error} onRetry={() => void order.refetch()} />;

  const o = order.data;
  const open = o.items.filter((i) => i.remainingQuantity !== '0');
  const typed = o.items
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
    if (!date) found.deliveryDate = tc('required');
    if (typed.length === 0) found.items = tf('noLines');
    for (const { item, value } of typed) {
      const key = `items.${item.id}.quantity`;
      if (!isPositiveQuantity(value, units.decimalsOf(item.product.unitKey)))
        found[key] = tc('quantityInvalid');
      // What is left is a plain decimal string on both sides: compare without floats.
      else if (moreThan(value, item.remainingQuantity)) found[key] = tf('tooLarge');
    }
    const cleanFreight = canTakeFare ? cleanMoneyInput(freight) : '';
    if (cleanFreight && (!MONEY_PATTERN.test(cleanFreight) || !/[1-9]/.test(cleanFreight)))
      found.freightAmount = tf('freightAmountInvalid');
    if (cleanFreight && !chosenMethod) found.freightMethod = tf('freightMethodRequired');
    if (cleanFreight && account.missing) found.freightAccountId = ta('required');
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;

    const input: DeliveryInput = {
      orderId: o.id,
      deliveryDate: date,
      items: typed.map((l) => ({ orderItemId: l.item.id, quantity: l.value })),
    };
    if (transport.trim()) input.transportReference = transport.trim();
    if (note.trim()) input.note = note.trim();
    if (cleanFreight) {
      input.freightAmount = cleanFreight;
      if (chosenMethod) input.freightMethod = chosenMethod;
      if (account.accountId) input.freightAccountId = account.accountId;
    }

    inFlight.current = true;
    try {
      const result = await create.mutateAsync({
        input,
        idempotencyKey,
        summary: { party: nameOf(o.customer) },
        // The order is not on the server yet: this waits for it (core/offline/sync-engine.ts).
        dependsOn: queued ? queuedEntryId(orderId) : undefined,
      });
      const deliveries = `/b/${encodeURIComponent(slug)}/deliveries`;
      router.push(
        result.queued
          ? `${deliveries}?saved=queued`
          : `${deliveries}/${result.response!.id}?saved=created`,
      );
    } catch (cause) {
      // The API numbers delivery lines by their position in the request, not by order-item id.
      const indexed = typed.map((l, i) => ({ key: `items.${i}.quantity`, id: l.item.id }));
      const split = errorMessage.split(cause, [
        'deliveryDate',
        'transportReference',
        'note',
        'freightAmount',
        'freightMethod',
        'freightAccountId',
        'items',
        ...indexed.map((x) => x.key),
        ...indexed.map((x) => `items.${x.id}.quantity`),
      ]);
      const fields: Errors = {};
      let formMessage = split.form;
      for (const [key, message] of Object.entries(split.fields)) {
        const hit = indexed.find((x) => x.key === key);
        const line = hit ? typed.find((l) => l.item.id === hit.id) : undefined;
        const detailed = salesError(cause, line ? units.nameOf(line.item.product.unitKey) : '');
        fields[hit ? `items.${hit.id}.quantity` : key] = detailed ?? message;
      }
      if (Object.keys(fields).length === 0) formMessage = salesError(cause) ?? split.form;
      setErrors(fields);
      setFormError(formMessage);
      inFlight.current = false;
    }
  };

  const fid = (key: string) => `${id}-${key}`;
  const pending = create.isPending;

  return (
    <FormCard onSubmit={onSubmit}>
      <FormError message={formError} />
      <FormPanel>
        <FormSection description={tf('intro')}>
          <dl className="grid gap-x-6 gap-y-1 rounded-card border border-border bg-surface p-2 sm:grid-cols-[auto_1fr]">
            <dt className="text-sm text-fg-muted">{tc('order')}</dt>
            <dd className="font-mono font-medium">{o.code}</dd>
            <dt className="text-sm text-fg-muted">{tc('customer')}</dt>
            <dd className="font-medium">{nameOf(o.customer)}</dd>
          </dl>

          <div className={formGrid3}>
            <Field id={fid('date')} label={t('deliveryDate')} error={errors.deliveryDate}>
              <input
                id={fid('date')}
                type="date"
                required
                max={today}
                min={o.orderDate}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                aria-invalid={Boolean(errors.deliveryDate) || undefined}
                aria-describedby={describedBy(fid('date'), { error: Boolean(errors.deliveryDate) })}
                className={inputClass}
              />
            </Field>
          </div>
        </FormSection>

        <FormSection title={to('detail.items')} headingId={fid('lines')}>
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {open.length > 0 ? (
              <Button
                variant="secondary"
                onClick={() =>
                  setQuantities(Object.fromEntries(open.map((i) => [i.id, i.remainingQuantity])))
                }
                disabled={pending}
              >
                {tf('fillAll')}
              </Button>
            ) : null}
          </div>
          {errors.items ? (
            <p className="text-sm font-medium text-danger" role="alert">
              {errors.items}
            </p>
          ) : null}
          {open.length === 0 ? (
            <p className="text-sm text-fg-muted">{tf('nothingLeft')}</p>
          ) : (
            <ul className="space-y-1.5">
              {open.map((item, i) => {
                const key = `items.${item.id}.quantity`;
                const decimals = units.decimalsOf(item.product.unitKey);
                return (
                  <li
                    key={item.id}
                    className="grid gap-1.5 rounded-card border border-border bg-surface p-2 sm:grid-cols-[minmax(0,2fr)_auto_minmax(0,1fr)] sm:items-start"
                  >
                    <div className="min-w-0">
                      <p className="text-sm text-fg-muted">{tc('product')}</p>
                      <p className="font-medium">
                        <ProductName product={item.product} name={nameOf(item.product)} />
                      </p>
                    </div>
                    <div className="sm:text-right">
                      <p className="text-sm text-fg-muted">{tf('remaining')}</p>
                      <p className="py-2 font-semibold tabular-nums">
                        {format.quantity(item.remainingQuantity)}{' '}
                        <span className="text-xs font-normal text-fg-muted">
                          {units.nameOf(item.product.unitKey)}
                        </span>
                      </p>
                    </div>
                    <Field
                      id={fid(`q${i}`)}
                      label={tc('quantityWithUnit', { unit: units.nameOf(item.product.unitKey) })}
                      error={errors[key]}
                    >
                      <input
                        id={fid(`q${i}`)}
                        inputMode={decimals > 0 ? 'decimal' : 'numeric'}
                        autoComplete="off"
                        value={quantities[item.id] ?? ''}
                        onChange={(e) =>
                          setQuantities((q) => ({ ...q, [item.id]: e.target.value }))
                        }
                        aria-invalid={Boolean(errors[key]) || undefined}
                        aria-describedby={errors[key] ? `${fid(`q${i}`)}-error` : undefined}
                        className={inputClass}
                      />
                    </Field>
                  </li>
                );
              })}
            </ul>
          )}
          <dl className="grid gap-x-6 gap-y-1 rounded-card border border-border bg-surface p-2 sm:grid-cols-[auto_1fr]">
            <dt className="text-sm text-fg-muted">{tc('totalQuantity')}</dt>
            <dd className="font-semibold tabular-nums" aria-live="polite">
              {totalQuantity !== null && typed.length > 0 ? format.quantity(totalQuantity) : '—'}
            </dd>
          </dl>
        </FormSection>

        <FormSection>
          <div className={formGrid}>
            <TextInput
              id={fid('transport')}
              label={t('transportReference')}
              hint={t('transportReferenceHint')}
              value={transport}
              onChange={setTransport}
              error={errors.transportReference}
              maxLength={SALES_LIMITS.transportReference}
            />
            <TextInput
              id={fid('note')}
              label={tc('note')}
              value={note}
              onChange={setNote}
              error={errors.note}
              maxLength={SALES_LIMITS.note}
            />
          </div>
        </FormSection>

        {canTakeFare ? (
          <FormSection>
            <div className={formGrid}>
              <Field
                id={fid('freight')}
                label={tf('freightAmount')}
                hint={tf('freightAmountHint')}
                error={errors.freightAmount}
              >
                <input
                  id={fid('freight')}
                  inputMode="numeric"
                  autoComplete="off"
                  value={freight}
                  onChange={(e) => setFreight(e.target.value)}
                  aria-invalid={Boolean(errors.freightAmount) || undefined}
                  aria-describedby={describedBy(fid('freight'), {
                    hint: true,
                    error: Boolean(errors.freightAmount),
                  })}
                  className={inputClass}
                />
                <MoneyInWords value={freight} />
              </Field>
              <Field
                id={fid('freightMethod')}
                label={tf('freightMethod')}
                error={errors.freightMethod}
              >
                <select
                  id={fid('freightMethod')}
                  value={chosenMethod}
                  onChange={(e) => setFreightMethod(e.target.value)}
                  aria-invalid={Boolean(errors.freightMethod) || undefined}
                  aria-describedby={
                    errors.freightMethod ? `${fid('freightMethod')}-error` : undefined
                  }
                  className={inputClass}
                >
                  <option value="">{tf('freightMethodChoose')}</option>
                  {(methods.data ?? []).map((m) => (
                    <option key={m} value={m}>
                      {methodLabel(m)}
                    </option>
                  ))}
                </select>
              </Field>
              <AccountField
                id={fid('freightAccount')}
                choice={account}
                error={errors.freightAccountId}
              />
            </div>
          </FormSection>
        ) : null}
      </FormPanel>

      <FormActions>
        <Button type="submit" size="lg" disabled={pending || open.length === 0} aria-busy={pending}>
          {pending ? tc('saving') : tc('save')}
        </Button>
        <Button variant="secondary" size="lg" onClick={() => router.back()} disabled={pending}>
          {tc('cancel')}
        </Button>
      </FormActions>
    </FormCard>
  );
}

/** `a > b` for two non-negative decimal strings, compared digit by digit (no floats). */
export function moreThan(a: string, b: string): boolean {
  const pad = (v: string) => {
    const [int = '0', frac = ''] = v.split('.');
    return { int: int.replace(/^0+(?=\d)/, ''), frac };
  };
  const x = pad(a);
  const y = pad(b);
  if (x.int.length !== y.int.length) return x.int.length > y.int.length;
  if (x.int !== y.int) return x.int > y.int;
  const width = Math.max(x.frac.length, y.frac.length);
  return x.frac.padEnd(width, '0') > y.frac.padEnd(width, '0');
}
