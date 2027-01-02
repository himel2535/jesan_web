'use client';

import { Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { newIdempotencyKey } from '@/core/approvals/api';
import { useErrorMessage } from '@/core/api/field-errors';
import { useCan } from '@/core/auth/can';
import { businessToday } from '@/core/i18n/format';
import { useFormat } from '@/core/i18n/use-format';
import { MONEY_PATTERN, cleanMoneyInput, multiplyMoney, sumMoney } from '@/core/lib/money';
import { cleanQuantityInput, isPositiveQuantity, sumQuantity } from '@/core/lib/quantity';
import { Button } from '@/core/ui/button';
import { FormActions, FormCard, FormStep } from '@/core/ui/form-layout';
import { cn } from '@/core/ui/cn';
import { MoneyInWords } from '@/core/ui/money-in-words';
import { Field, describedBy, inputClass } from '@/core/ui/text-field';
import { useNameOf } from '../../master-data/shared/display';
import { TextInput } from '../../master-data/shared/fields';
import { FormError } from '../../master-data/shared/states';
import type { Customer, Product } from '../../master-data/types';
import { AccountField, useAccountChoice } from '../../bank-accounts/account-field';
import { ProductPicker, useWarmProductPicker } from '../../purchases/product-picker';
import { useCollectionMethods, useCreateCollection, useCreateOrderOffline } from '../api';
import { FormSkeleton } from '../skeletons';
import { DELIVERY_DAY_CHIPS, parseDays, promisedDate, windowForDays } from './delivery-days';
import {
  CustomerPicker,
  ProductName,
  useMethodLabel,
  useUnitInfo,
  useWarmCustomerPicker,
} from '../shared';
import { SrField } from '../sr';
import { SALES_LIMITS, type CollectionInput, type OrderInput } from '../types';

interface Line {
  product: Pick<Product, 'id' | 'code' | 'nameEn' | 'nameBn' | 'unitKey'>;
  quantity: string;
  unitPrice: string;
}

type Errors = Record<string, string | undefined>;

/**
 * New order (`sale.create`). The price is typed per order line and is never compared with the
 * purchase price: selling below cost raises no warning (proposal). Line totals and the grand
 * total are shown for checking only, with exact decimal maths on strings.
 *
 * An advance can be collected in the same form (`collection.create`): the API has no single
 * call for both, so the order is saved first and the collection second. If the collection
 * fails the order stays and the detail page says so — safer than risking a double entry.
 */
export function OrderForm({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.sales.orders');
  const tf = useTranslations('dealership.sales.orders.form');
  const tplace = useTranslations('dealership.sales.place');
  const tc = useTranslations('dealership.sales.common');
  const tcol = useTranslations('dealership.sales.collections');
  const ta = useTranslations('dealership.bankAccounts.field');
  const format = useFormat();
  const nameOf = useNameOf();
  const router = useRouter();
  const id = useId();
  const errorMessage = useErrorMessage();
  const units = useUnitInfo(slug, businessId);
  const methodLabel = useMethodLabel();
  const canCollect = useCan('collection.create');
  const canAddCustomer = useCan('customer.manage');
  const methods = useCollectionMethods(slug, businessId, canCollect);
  // Both pickers sit behind the skeleton gate below; start their lists now, in this wave.
  useWarmCustomerPicker(slug, businessId, 'true');
  useWarmProductPicker(slug, businessId);
  const create = useCreateOrderOffline(slug, businessId);
  const collect = useCreateCollection(slug, businessId);
  const [orderKey] = useState(newIdempotencyKey);
  const [collectionKey] = useState(newIdempotencyKey);
  const inFlight = useRef(false);
  const today = useMemo(() => businessToday(), []);

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [date, setDate] = useState(today);
  const [days, setDays] = useState('2');
  const [lines, setLines] = useState<Line[]>([]);
  const [note, setNote] = useState('');
  const [srId, setSrId] = useState('');
  const [takeAdvance, setTakeAdvance] = useState(false);
  const [advance, setAdvance] = useState('');
  const [method, setMethod] = useState('');
  const [reference, setReference] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const lineTotals = lines.map((l) =>
    multiplyMoney(cleanQuantityInput(l.quantity), cleanMoneyInput(l.unitPrice)),
  );
  const grandTotal =
    lines.length > 0 && lineTotals.every((v) => v !== null)
      ? sumMoney(lineTotals as string[])
      : null;
  const totalQuantity = lines.every((l) =>
    isPositiveQuantity(cleanQuantityInput(l.quantity), units.decimalsOf(l.product.unitKey)),
  )
    ? sumQuantity(lines.map((l) => cleanQuantityInput(l.quantity)))
    : null;

  const setLine = (index: number, change: Partial<Line>) =>
    setLines((all) => all.map((l, i) => (i === index ? { ...l, ...change } : l)));

  const promised = promisedDate(date, days);
  const chosenMethod = method;
  const account = useAccountChoice(slug, businessId, chosenMethod, { enabled: canCollect });

  const validate = (): Errors => {
    const found: Errors = {};
    if (!customer) found.customerId = tf('customerRequired');
    if (!date) found.orderDate = tc('required');
    if (parseDays(days) === null) found.days = tf('daysInvalid');
    if (lines.length === 0) found.lines = tf('noLines');
    if (lines.length > SALES_LIMITS.lines) found.lines = tf('tooManyLines');
    lines.forEach((l, i) => {
      if (!isPositiveQuantity(cleanQuantityInput(l.quantity), units.decimalsOf(l.product.unitKey)))
        found[`items.${i}.quantity`] = tc('quantityInvalid');
      if (!MONEY_PATTERN.test(cleanMoneyInput(l.unitPrice)))
        found[`items.${i}.unitPrice`] = tc('priceInvalid');
    });
    if (takeAdvance) {
      const amount = cleanMoneyInput(advance);
      if (!MONEY_PATTERN.test(amount) || !/[1-9]/.test(amount))
        found.amount = tcol('amountInvalid');
      if (!chosenMethod) found.method = tcol('methodRequired');
      if (account.missing) found.accountId = ta('required');
    }
    return found;
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;
    const found = validate();
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;

    const input: OrderInput = {
      customerId: customer!.id,
      deliveryWindow: windowForDays(parseDays(days)!),
      orderDate: date,
      items: lines.map((l) => ({
        productId: l.product.id,
        quantity: cleanQuantityInput(l.quantity),
        unitPrice: cleanMoneyInput(l.unitPrice),
      })),
    };
    if (promised) input.deliverBy = promised;
    if (note.trim()) input.note = note.trim();
    if (srId) input.srId = srId;

    inFlight.current = true;
    const base = `/b/${encodeURIComponent(slug)}/sales`;
    let orderId: string;
    try {
      const result = await create.mutateAsync({
        input,
        idempotencyKey: orderKey,
        summary: { party: nameOf(customer!), amount: grandTotal ?? undefined },
      });
      if (result.queued) {
        router.push(`${base}?saved=queued`);
        return;
      }
      orderId = result.response!.id;
    } catch (error) {
      const fields = [
        'customerId',
        'orderDate',
        'deliveryWindow',
        'deliverBy',
        'note',
        'srId',
        ...lines.flatMap((_, i) => [
          `items.${i}.productId`,
          `items.${i}.quantity`,
          `items.${i}.unitPrice`,
        ]),
      ];
      const split = errorMessage.split(error, fields);
      setErrors(split.fields);
      setFormError(split.form);
      inFlight.current = false;
      return;
    }

    if (takeAdvance) {
      const collection: CollectionInput = {
        customerId: customer!.id,
        orderId,
        method: chosenMethod,
        amount: cleanMoneyInput(advance),
      };
      if (account.accountId) collection.accountId = account.accountId;
      if (reference.trim()) collection.reference = reference.trim();
      try {
        await collect.mutateAsync({ input: collection, idempotencyKey: collectionKey });
      } catch (error) {
        const reason = errorMessage.message(error);
        router.push(
          `${base}/${orderId}?saved=created-no-advance&reason=${encodeURIComponent(reason)}`,
        );
        return;
      }
    }
    router.push(`${base}/${orderId}?saved=created`);
  };

  if (units.isPending) return <FormSkeleton />;
  const fid = (key: string) => `${id}-${key}`;
  const pending = create.isPending || collect.isPending;

  return (
    <FormCard onSubmit={onSubmit}>
      <FormError message={formError} />

      <FormStep
        step={1}
        tint="sky"
        headingId={fid('customer-heading')}
        title={tf('stepCustomer')}
        help={tf('stepCustomerHelp')}
      >
        {customer ? (
          <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-border bg-surface p-2">
            <p>
              <span className="block text-lg font-semibold">
                <span className="font-mono text-sm font-normal text-fg-muted">{customer.code}</span>{' '}
                {nameOf(customer)}
              </span>
              <span className="text-sm text-fg-muted">
                {[customer.phone, customer.area ? nameOf(customer.area) : null]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </p>
            <Button variant="secondary" onClick={() => setCustomer(null)} disabled={pending}>
              {tf('changeCustomer')}
            </Button>
          </div>
        ) : (
          <div className="grid items-start gap-1.5 lg:grid-cols-[minmax(0,1fr)_auto]">
            <div className="min-w-0">
              {/* Only active customers: no new order for an inactive one (API §11). */}
              <CustomerPicker
                slug={slug}
                businessId={businessId}
                label={`${tf('customer')} *`}
                active="true"
                onPick={(c) => {
                  setCustomer(c);
                  setErrors((e) => ({ ...e, customerId: undefined }));
                }}
              />
            </div>
            {canAddCustomer ? (
              <Link
                href={`/b/${encodeURIComponent(slug)}/customers/new`}
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-surface px-4 text-sm font-medium hover:bg-surface-muted lg:mt-[1.625rem]"
              >
                {tf('addCustomer')}
              </Link>
            ) : null}
          </div>
        )}
        {errors.customerId ? (
          <p className="text-sm font-medium text-danger" role="alert">
            {errors.customerId}
          </p>
        ) : null}
      </FormStep>

      <FormStep
        step={2}
        tint="mint"
        headingId={fid('lines')}
        title={tf('stepProducts')}
        help={tf('stepProductsHelp')}
      >
        {lines.length < SALES_LIMITS.lines ? (
          <ProductPicker
            slug={slug}
            businessId={businessId}
            label={tf('addProduct')}
            excludeIds={lines.map((l) => l.product.id)}
            onPick={(product) => {
              setLines((all) => [...all, { product, quantity: '', unitPrice: '' }]);
              setErrors((e) => ({ ...e, lines: undefined }));
            }}
          />
        ) : null}
        {errors.lines ? (
          <p className="text-sm font-medium text-danger" role="alert">
            {errors.lines}
          </p>
        ) : null}
        {lines.length > 0 ? (
          <ul className="space-y-1.5">
            {lines.map((line, i) => {
              const name = nameOf(line.product);
              const decimals = units.decimalsOf(line.product.unitKey);
              const qtyError = errors[`items.${i}.quantity`];
              const priceError = errors[`items.${i}.unitPrice`];
              return (
                <li
                  key={line.product.id}
                  className="grid gap-1.5 rounded-card border border-border bg-surface p-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto_auto] sm:items-start"
                >
                  <div className="min-w-0">
                    <p className="text-sm text-fg-muted">{tc('product')}</p>
                    <p className="font-medium">
                      <ProductName
                        product={{ ...line.product, nameBn: line.product.nameBn }}
                        name={name}
                      />
                    </p>
                  </div>
                  <Field
                    id={fid(`q${i}`)}
                    label={tc('quantityWithUnit', { unit: units.nameOf(line.product.unitKey) })}
                    error={qtyError}
                  >
                    <input
                      id={fid(`q${i}`)}
                      inputMode={decimals > 0 ? 'decimal' : 'numeric'}
                      autoComplete="off"
                      value={line.quantity}
                      onChange={(e) => setLine(i, { quantity: e.target.value })}
                      aria-invalid={Boolean(qtyError) || undefined}
                      aria-describedby={qtyError ? `${fid(`q${i}`)}-error` : undefined}
                      className={inputClass}
                    />
                  </Field>
                  <Field id={fid(`p${i}`)} label={tc('unitPrice')} error={priceError}>
                    <input
                      id={fid(`p${i}`)}
                      inputMode="numeric"
                      autoComplete="off"
                      value={line.unitPrice}
                      onChange={(e) => setLine(i, { unitPrice: e.target.value })}
                      aria-invalid={Boolean(priceError) || undefined}
                      aria-describedby={priceError ? `${fid(`p${i}`)}-error` : undefined}
                      className={inputClass}
                    />
                    <MoneyInWords value={line.unitPrice} />
                  </Field>
                  <div className="sm:text-right">
                    <p className="text-sm text-fg-muted">{tc('lineTotal')}</p>
                    <p className="min-h-10 py-2 font-semibold tabular-nums" aria-live="polite">
                      {lineTotals[i] !== null ? format.money(lineTotals[i]!) : '—'}
                    </p>
                  </div>
                  <div className="sm:pt-6">
                    <Button
                      variant="ghost"
                      onClick={() => setLines((all) => all.filter((_, j) => j !== i))}
                      aria-label={tf('remove', { name })}
                      disabled={pending}
                    >
                      <Trash2 aria-hidden className="size-4" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-lg border border-dashed border-border bg-surface px-2 py-3 text-center text-sm text-fg-muted">
            {tf('noLinesYet')}
          </p>
        )}
        <dl className="grid gap-x-6 gap-y-0.5 rounded-lg border border-border bg-tint-lilac p-2 max-sm:grid-flow-col max-sm:grid-cols-2 max-sm:grid-rows-2 sm:grid-cols-[1fr_auto] sm:items-baseline">
          <dt className="text-sm text-fg-muted">{tc('totalQuantity')}</dt>
          <dd className="text-lg font-semibold tabular-nums sm:text-right">
            {totalQuantity !== null && lines.length > 0 ? format.quantity(totalQuantity) : '—'}
          </dd>
          <dt className="text-sm text-fg-muted">{tf('grandTotal')}</dt>
          <dd className="text-2xl font-bold tabular-nums sm:text-right">
            {grandTotal !== null ? format.money(grandTotal) : '—'}
          </dd>
        </dl>
      </FormStep>

      <FormStep step={3} headingId={fid('when')} title={tf('stepWhen')} help={tf('stepWhenHelp')}>
        <div className="grid items-start gap-2.5 lg:grid-cols-[1fr_1.7fr_1fr]">
          <Field
            id={fid('date')}
            label={`${t('orderDate')} *`}
            hint={tf('dateHint')}
            error={errors.orderDate}
          >
            <input
              id={fid('date')}
              type="date"
              required
              max={today}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-invalid={Boolean(errors.orderDate) || undefined}
              aria-describedby={describedBy(fid('date'), {
                hint: true,
                error: Boolean(errors.orderDate),
              })}
              className={inputClass}
            />
          </Field>
          <Field
            id={fid('days')}
            label={`${tf('days')} *`}
            hint={tf('daysHint')}
            error={errors.deliverBy ?? errors.deliveryWindow ?? errors.days}
          >
            <div className="flex flex-wrap items-center gap-2">
              <input
                id={fid('days')}
                inputMode="numeric"
                autoComplete="off"
                value={days}
                onChange={(e) => setDays(e.target.value.replace(/\D/g, '').slice(0, 3))}
                aria-invalid={Boolean(errors.days || errors.deliverBy) || undefined}
                aria-describedby={describedBy(fid('days'), {
                  hint: true,
                  error: Boolean(errors.days || errors.deliverBy || errors.deliveryWindow),
                })}
                className={cn(inputClass, 'w-24! flex-none')}
              />
              <div className="flex flex-wrap gap-2" role="group" aria-label={tf('daysQuick')}>
                {DELIVERY_DAY_CHIPS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setDays(String(n))}
                    aria-pressed={days === String(n)}
                    className={cn(
                      'min-h-10 rounded-lg border border-border px-3 text-sm font-medium hover:bg-surface-muted',
                      days === String(n) ? 'bg-primary text-primary-fg' : 'bg-surface',
                    )}
                  >
                    {n === 0 ? tf('daysToday') : tf('daysChip', { count: format.number(n) })}
                  </button>
                ))}
              </div>
            </div>
          </Field>
          <div className="space-y-1.5">
            <span id={fid('promised-label')} className="block text-sm font-medium text-fg">
              {t('deliverBy')}
            </span>
            <output
              aria-labelledby={fid('promised-label')}
              aria-live="polite"
              className="flex min-h-11 w-full items-center rounded-lg border border-border bg-surface-muted px-3 text-base font-semibold"
            >
              {promised ? format.date(`${promised}T00:00:00+06:00`) : '—'}
            </output>
          </div>
        </div>
      </FormStep>

      <FormStep
        step={4}
        headingId={fid('extra')}
        title={tf('stepExtra')}
        help={tf('stepExtraHelp')}
      >
        <div className={canCollect ? 'grid items-start gap-2.5 lg:grid-cols-2' : undefined}>
          <div className="space-y-2.5">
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
              hint={tplace('orderSrHint')}
            />
          </div>
          {canCollect ? (
            <fieldset className="space-y-1.5 rounded-card border border-border bg-tint-peach p-2">
              <legend className="sr-only">{tf('advanceTitle')}</legend>
              <p aria-hidden className="font-semibold">
                {tf('advanceTitle')}
              </p>
              <label className="flex min-h-10 items-center gap-3 text-sm font-medium">
                <input
                  type="checkbox"
                  className="size-5"
                  checked={takeAdvance}
                  onChange={(e) => setTakeAdvance(e.target.checked)}
                />
                {tf('advanceToggle')}
              </label>
              <p className="text-sm text-fg-muted">{tf('advanceHint')}</p>
              {takeAdvance ? (
                <div
                  className={cn(
                    'grid gap-2.5',
                    account.options.length > 0 ? 'sm:grid-cols-2' : 'sm:grid-cols-3',
                  )}
                >
                  <Field id={fid('amount')} label={tc('amount')} error={errors.amount}>
                    <input
                      id={fid('amount')}
                      inputMode="numeric"
                      autoComplete="off"
                      value={advance}
                      onChange={(e) => setAdvance(e.target.value)}
                      aria-invalid={Boolean(errors.amount) || undefined}
                      aria-describedby={errors.amount ? `${fid('amount')}-error` : undefined}
                      className={inputClass}
                    />
                    <MoneyInWords value={advance} />
                  </Field>
                  <Field id={fid('method')} label={tcol('method')} error={errors.method}>
                    <select
                      id={fid('method')}
                      value={chosenMethod}
                      onChange={(e) => setMethod(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">{tcol('methodChoose')}</option>
                      {(methods.data ?? []).map((m) => (
                        <option key={m} value={m}>
                          {methodLabel(m)}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <AccountField id={fid('account')} choice={account} error={errors.accountId} />
                  <TextInput
                    id={fid('reference')}
                    label={tcol('reference')}
                    value={reference}
                    onChange={setReference}
                    error={errors.reference}
                    maxLength={SALES_LIMITS.reference}
                  />
                </div>
              ) : null}
            </fieldset>
          ) : null}
        </div>
      </FormStep>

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
