'use client';

import { Ban, FilePen, RotateCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { type RequestTarget, useRequestChange } from '@/core/approvals/request-dialog';
import { useErrorMessage } from '@/core/api/field-errors';
import { useCan } from '@/core/auth/can';
import { businessToday } from '@/core/i18n/format';
import {
  acceptsMoney,
  cleanMoneyInput,
  compareMoney,
  MONEY_PATTERN,
  multiplyMoney,
  sameMoney,
  sumMoney,
} from '@/core/lib/money';
import { cleanQuantityInput, isPositiveQuantity } from '@/core/lib/quantity';
import { Button } from '@/core/ui/button';
import { NO_ACTIONS, presentItems, type RecordActions } from '@/core/ui/detail-page';
import { ConfirmDialog } from '@/core/ui/confirm-dialog';
import { Modal } from '@/core/ui/modal';
import { MoneyInWords } from '@/core/ui/money-in-words';
import { Field, describedBy, inputClass } from '@/core/ui/text-field';
import { useUnits } from '../master-data/api';
import { useNameOf } from '../master-data/shared/display';
import { ReasonInput, TextInput, reasonError } from '../master-data/shared/fields';
import { FormError } from '../master-data/shared/states';
import { useCorrectPurchase, useSupplierPaymentMethods, useVoidPurchase } from './api';
import { useSupplierMethodLabel } from './shared';
import { useStockInsufficientMessage } from './stock-error';
import { useSupplierDueMessage } from './supplier-due-error';
import { PURCHASE_LIMITS, type Purchase, type PurchasePatch } from './types';
import { AccountField, useAccountChoice } from '../bank-accounts/account-field';
import { channelOf } from '../bank-accounts/label';
import { useAccountRequestField } from '../bank-accounts/request-field';

/**
 * Void / correct a purchase. Who may do what directly (docs/API.md §10):
 * - void: `purchase.void` · date and bags: `purchase.edit` · prices, paid amount and payment
 *   method: `purchase.edit` + `product.cost.view` · note and paper number: `purchase.create`.
 * Anything the user may not do directly but may ASK for (`change.request`) goes into one
 * "Request a correction" button (4d dialog). Nothing for a void purchase.
 */
export function usePurchaseActions({
  slug,
  businessId,
  purchase,
  onDone,
}: {
  slug: string;
  businessId: string;
  purchase: Purchase;
  onDone: (message: string) => void;
}): RecordActions {
  const t = useTranslations('dealership.purchases');
  const nameOf = useNameOf();
  const units = useUnits(slug, businessId);
  const canVoid = useCan('purchase.void');
  const canEdit = useCan('purchase.edit');
  const canCreate = useCan('purchase.create');
  const canSeeCost = useCan('product.cost.view');
  const canRequest = useCan('change.request');
  const canReturn = useCan('purchase.return.create');
  const [dialog, setDialog] = useState<'void' | 'correct' | null>(null);
  const showPrices = purchase.items.some((i) => i.unitPrice !== undefined);
  const hasReturnable = purchase.items.some(
    (item) => Number(item.quantity) > Number(item.returnedQuantity),
  );
  const canEditPayment = canEdit && canSeeCost;
  const paymentMethods = useSupplierPaymentMethods(slug, businessId, canEditPayment);
  const methodLabel = useSupplierMethodLabel();
  const decimalsOf = (key: string) => units.data?.items.find((u) => u.key === key)?.decimals ?? 0;

  const accountField = useAccountRequestField(
    'paymentAccountId',
    purchase.paymentAccount?.id ?? null,
    canRequest && !canEdit,
  );
  const requestTarget = useMemo((): RequestTarget | null => {
    if (!canRequest || purchase.status === 'void') return null;
    const fields: RequestTarget['fields'] = [];
    if (!canEdit) {
      fields.push({ key: 'purchaseDate', type: 'date', current: purchase.purchaseDate });
      for (const item of purchase.items) {
        const product = `${item.product.code} ${nameOf(item.product)}`;
        fields.push({
          key: `items.${item.id}.quantity`,
          type: 'quantity',
          current: item.quantity,
          label: `${t('form.quantity')} · ${product}`,
          decimals: decimalsOf(item.product.unitKey),
        });
        if (canSeeCost && item.unitPrice !== undefined) {
          fields.push({
            key: `items.${item.id}.unitPrice`,
            type: 'money',
            current: item.unitPrice,
            label: `${t('form.unitPrice')} · ${product}`,
          });
        }
      }
      if (canSeeCost && purchase.paidAmount !== undefined) {
        fields.push({ key: 'paidAmount', type: 'money', current: purchase.paidAmount });
      }
      fields.push({
        key: 'paymentMethod',
        type: 'text',
        current: purchase.paymentMethod,
        maxLength: 32,
      });
      if (accountField) fields.push(accountField);
    }
    if (!canCreate) {
      fields.push({
        key: 'supplierReference',
        type: 'text',
        current: purchase.supplierReference,
        maxLength: PURCHASE_LIMITS.supplierReference,
      });
      fields.push({
        key: 'note',
        type: 'text',
        current: purchase.note,
        maxLength: PURCHASE_LIMITS.note,
      });
    }
    if (fields.length === 0 && canVoid) return null;
    return {
      entityType: 'purchase',
      entityId: purchase.id,
      name: purchase.code,
      fields,
      voidable: !canVoid,
    };
    // decimalsOf depends on units data
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountField, canCreate, canEdit, canRequest, canSeeCost, canVoid, purchase, units.data, t]);

  const request = useRequestChange(slug, requestTarget, onDone);
  const canCorrect = canEdit || canCreate;
  if (purchase.status === 'void') return NO_ACTIONS;

  return {
    correctItem: canCorrect
      ? {
          key: 'correct',
          label: t('actions.correct'),
          icon: <FilePen aria-hidden className="size-4" />,
          onSelect: () => setDialog('correct'),
        }
      : null,
    otherItems: presentItems([
      canReturn &&
        hasReturnable && {
          key: 'return',
          label: t('actions.return'),
          icon: <RotateCcw aria-hidden className="size-4" />,
          href: `/b/${encodeURIComponent(slug)}/purchase-returns/new?purchaseId=${encodeURIComponent(purchase.id)}`,
        },
      request.item,
      canVoid && {
        key: 'void',
        label: t('actions.void'),
        icon: <Ban aria-hidden className="size-4" />,
        tone: 'danger',
        onSelect: () => setDialog('void'),
      },
    ]),
    dialogs: (
      <>
        {request.dialog}
        {dialog === 'void' ? (
          <VoidDialog
            slug={slug}
            businessId={businessId}
            purchase={purchase}
            onClose={() => setDialog(null)}
            onDone={(m) => (setDialog(null), onDone(m))}
          />
        ) : null}
        {dialog === 'correct' ? (
          <CorrectDialog
            slug={slug}
            businessId={businessId}
            purchase={purchase}
            canEdit={canEdit}
            canCreate={canCreate}
            canEditPrice={canEdit && canSeeCost && showPrices}
            canEditPayment={canEditPayment}
            paymentMethods={paymentMethods.data}
            methodLabel={methodLabel}
            decimalsOf={decimalsOf}
            onClose={() => setDialog(null)}
            onDone={(m) => (setDialog(null), onDone(m))}
          />
        ) : null}
      </>
    ),
  };
}

function VoidDialog({
  slug,
  businessId,
  purchase,
  onClose,
  onDone,
}: {
  slug: string;
  businessId: string;
  purchase: Purchase;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const t = useTranslations('dealership.purchases');
  const tc = useTranslations('dealership.common');
  const id = useId();
  const errorMessage = useErrorMessage();
  const stockMessage = useStockInsufficientMessage();
  const voidPurchase = useVoidPurchase(slug, businessId);
  const [reason, setReason] = useState('');
  const [showReasonError, setShowReasonError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const confirm = async () => {
    if (inFlight.current) return;
    if (reasonError(reason)) return setShowReasonError(true);
    inFlight.current = true;
    setError(null);
    try {
      await voidPurchase.mutateAsync({ id: purchase.id, reason: reason.trim() });
      onDone(t('void.done'));
    } catch (cause) {
      setError(stockMessage(cause) ?? errorMessage.message(cause));
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <ConfirmDialog
      open
      title={t('void.title', { code: purchase.code })}
      confirmLabel={t('void.confirm')}
      cancelLabel={tc('cancel')}
      danger
      pending={voidPurchase.isPending}
      pendingLabel={tc('saving')}
      error={error}
      onCancel={() => (voidPurchase.isPending ? undefined : onClose())}
      onConfirm={() => void confirm()}
    >
      <div className="space-y-2">
        <p>{t('void.body')}</p>
        <ReasonInput
          id={`${id}-reason`}
          value={reason}
          onChange={setReason}
          error={showReasonError && reasonError(reason) ? tc('reasonRequired') : undefined}
        />
      </div>
    </ConfirmDialog>
  );
}

function CorrectDialog({
  slug,
  businessId,
  purchase,
  canEdit,
  canCreate,
  canEditPrice,
  canEditPayment,
  paymentMethods,
  methodLabel,
  decimalsOf,
  onClose,
  onDone,
}: {
  slug: string;
  businessId: string;
  purchase: Purchase;
  canEdit: boolean;
  canCreate: boolean;
  canEditPrice: boolean;
  canEditPayment: boolean;
  paymentMethods: string[] | undefined;
  methodLabel: (method: string) => string;
  decimalsOf: (unitKey: string) => number;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const t = useTranslations('dealership.purchases');
  const ta = useTranslations('dealership.bankAccounts.field');
  const tc = useTranslations('dealership.common');
  const nameOf = useNameOf();
  const id = useId();
  const errorMessage = useErrorMessage();
  const stockMessage = useStockInsufficientMessage();
  const dueMessage = useSupplierDueMessage();
  const correct = useCorrectPurchase(slug, businessId);
  const today = useMemo(() => businessToday(), []);
  const [date, setDate] = useState(purchase.purchaseDate);
  const [lines, setLines] = useState(() =>
    purchase.items.map((i) => ({ id: i.id, quantity: i.quantity, unitPrice: i.unitPrice ?? '' })),
  );
  const [note, setNote] = useState(purchase.note ?? '');
  const [reference, setReference] = useState(purchase.supplierReference ?? '');
  const totalAmount = purchase.totalAmount ?? '0';
  const originalPaid = purchase.paidAmount ?? totalAmount;
  const initialPayment: 'full' | 'credit' | 'partial' = sameMoney(originalPaid, totalAmount)
    ? 'full'
    : sameMoney(originalPaid, '0')
      ? 'credit'
      : 'partial';
  const [payment, setPayment] = useState(initialPayment);
  const [paidAmount, setPaidAmount] = useState(initialPayment === 'partial' ? originalPaid : '');
  const [paymentMethod, setPaymentMethod] = useState(purchase.paymentMethod);
  const chosenMethod = paymentMethod || paymentMethods?.[0] || '';
  const [reason, setReason] = useState('');
  const account = useAccountChoice(slug, businessId, chosenMethod, {
    initial: purchase.paymentAccount?.id,
    auto: channelOf(chosenMethod) !== channelOf(purchase.paymentMethod),
    enabled: canEditPayment,
  });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const inFlight = useRef(false);

  /** The purchase's total after the lines as currently typed (null while any line is invalid). */
  const computeTotal = (): string | null => {
    const totals = purchase.items.map((orig, i) => {
      const line = lines[i]!;
      const q = cleanQuantityInput(line.quantity);
      const pr = canEditPrice ? cleanMoneyInput(line.unitPrice) : (orig.unitPrice ?? '0');
      return multiplyMoney(q, pr);
    });
    return totals.every((v) => v !== null) ? sumMoney(totals as string[]) : null;
  };

  /** Only real changes; a reason when the date, bags, prices or payment change. */
  const build = (): { patch: PurchasePatch; needsReason: boolean } => {
    const patch: PurchasePatch = {};
    if (canEdit && date !== purchase.purchaseDate) patch.purchaseDate = date;
    const items: NonNullable<PurchasePatch['items']> = [];
    purchase.items.forEach((orig, i) => {
      const line = lines[i]!;
      const change: { id: string; quantity?: string; unitPrice?: string } = { id: orig.id };
      const q = cleanQuantityInput(line.quantity);
      if (canEdit && q !== orig.quantity) change.quantity = q;
      const pr = cleanMoneyInput(line.unitPrice);
      if (canEditPrice && !sameMoney(pr, orig.unitPrice)) change.unitPrice = pr;
      if (change.quantity !== undefined || change.unitPrice !== undefined) items.push(change);
    });
    if (items.length) patch.items = items;
    if (canCreate && note.trim() !== (purchase.note ?? '')) patch.note = note.trim();
    if (canCreate && reference.trim() !== (purchase.supplierReference ?? ''))
      patch.supplierReference = reference.trim();
    if (canEditPayment) {
      // "full" left as "full": never send paidAmount — the server keeps the new total fully
      // paid by itself, even when the lines above change it. Only an explicit switch (to or
      // from credit/partial, or a retyped partial amount) needs an explicit value.
      if (payment === 'credit') {
        if (!sameMoney(originalPaid, '0')) patch.paidAmount = '0';
      } else if (payment === 'partial') {
        const clean = cleanMoneyInput(paidAmount);
        if (!sameMoney(clean, originalPaid)) patch.paidAmount = clean;
      } else if (initialPayment !== 'full') {
        const newTotal = computeTotal();
        if (newTotal !== null) patch.paidAmount = newTotal;
      }
      // Credit pays nothing now, so the method is meaningless there and never sent.
      if (payment !== 'credit' && chosenMethod && chosenMethod !== purchase.paymentMethod)
        patch.paymentMethod = chosenMethod;
      if (
        payment !== 'credit' &&
        account.accountId &&
        account.accountId !== purchase.paymentAccount?.id
      )
        patch.paymentAccountId = account.accountId;
    }
    const needsReason = Boolean(
      patch.purchaseDate ||
      patch.items ||
      patch.paidAmount !== undefined ||
      patch.paymentMethod ||
      patch.paymentAccountId,
    );
    if (needsReason) patch.reason = reason.trim();
    return { patch, needsReason };
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;
    const found: Record<string, string | undefined> = {};
    purchase.items.forEach((orig, i) => {
      const line = lines[i]!;
      if (
        canEdit &&
        !isPositiveQuantity(cleanQuantityInput(line.quantity), decimalsOf(orig.product.unitKey))
      )
        found[`items.${orig.id}.quantity`] = t('form.quantityInvalid');
      if (canEditPrice && !acceptsMoney(cleanMoneyInput(line.unitPrice), orig.unitPrice))
        found[`items.${orig.id}.unitPrice`] = t('form.priceInvalid');
    });
    if (canEditPayment && payment === 'partial') {
      const clean = cleanMoneyInput(paidAmount);
      const newTotal = computeTotal();
      if (!MONEY_PATTERN.test(clean) || !/[1-9]/.test(clean))
        found.paidAmount = t('form.paidAmountInvalid');
      else if (newTotal !== null && compareMoney(clean, newTotal) !== -1)
        found.paidAmount = t('form.paidAmountInvalid');
    }
    if (canEditPayment && payment !== 'credit' && account.missing)
      found.paymentAccountId = ta('required');
    const { patch, needsReason } = build();
    if (needsReason && reasonError(reason)) found.reason = t('correct.reasonNeeded');
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;
    if (Object.keys(patch).length === 0) return setFormError(t('correct.nothing'));

    inFlight.current = true;
    try {
      await correct.mutateAsync({ id: purchase.id, patch });
      onDone(t('correct.done'));
    } catch (cause) {
      const fields = [
        'purchaseDate',
        'note',
        'supplierReference',
        'paidAmount',
        'paymentMethod',
        'paymentAccountId',
        'reason',
        ...purchase.items.flatMap((i) => [`items.${i.id}.quantity`, `items.${i.id}.unitPrice`]),
      ];
      const split = errorMessage.split(cause, fields);
      const stock = stockMessage(cause);
      // STOCK_INSUFFICIENT names the line (items.<id>.quantity): say how much there is.
      if (stock) {
        for (const key of Object.keys(split.fields)) split.fields[key] = stock;
        if (Object.keys(split.fields).length === 0) split.form = stock;
      }
      setErrors(split.fields);
      setFormError(dueMessage(cause) ?? split.form);
    } finally {
      inFlight.current = false;
    }
  };

  const fid = (key: string) => `${id}-${key}`;
  return (
    <Modal
      open
      onClose={() => (correct.isPending ? undefined : onClose())}
      title={t('correct.title', { code: purchase.code })}
    >
      <form noValidate onSubmit={onSubmit} className="space-y-2.5">
        <p className="text-sm text-fg-muted">{t('correct.intro')}</p>
        <FormError message={formError} />
        {canEdit ? (
          <Field id={fid('date')} label={t('date')} error={errors.purchaseDate}>
            <input
              id={fid('date')}
              type="date"
              max={today}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-invalid={Boolean(errors.purchaseDate) || undefined}
              aria-describedby={describedBy(fid('date'), { error: Boolean(errors.purchaseDate) })}
              className={inputClass}
            />
          </Field>
        ) : null}
        {canEdit || canEditPrice ? (
          <ul className="space-y-1.5">
            {purchase.items.map((item, i) => {
              const qKey = `items.${item.id}.quantity`;
              const pKey = `items.${item.id}.unitPrice`;
              return (
                <li key={item.id} className="space-y-2 rounded-lg border border-border p-1.5">
                  <p className="text-sm font-medium">
                    <span className="font-mono text-xs text-fg-muted">{item.product.code}</span>{' '}
                    {nameOf(item.product)}
                  </p>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {canEdit ? (
                      <Field id={fid(`q${i}`)} label={t('form.quantity')} error={errors[qKey]}>
                        <input
                          id={fid(`q${i}`)}
                          inputMode="decimal"
                          autoComplete="off"
                          value={lines[i]!.quantity}
                          onChange={(e) =>
                            setLines((all) =>
                              all.map((l, j) => (j === i ? { ...l, quantity: e.target.value } : l)),
                            )
                          }
                          aria-invalid={Boolean(errors[qKey]) || undefined}
                          aria-describedby={errors[qKey] ? `${fid(`q${i}`)}-error` : undefined}
                          className={inputClass}
                        />
                      </Field>
                    ) : null}
                    {canEditPrice ? (
                      <Field id={fid(`p${i}`)} label={t('form.unitPrice')} error={errors[pKey]}>
                        <input
                          id={fid(`p${i}`)}
                          inputMode="numeric"
                          autoComplete="off"
                          value={lines[i]!.unitPrice}
                          onChange={(e) =>
                            setLines((all) =>
                              all.map((l, j) =>
                                j === i ? { ...l, unitPrice: e.target.value } : l,
                              ),
                            )
                          }
                          aria-invalid={Boolean(errors[pKey]) || undefined}
                          aria-describedby={errors[pKey] ? `${fid(`p${i}`)}-error` : undefined}
                          className={inputClass}
                        />
                        <MoneyInWords value={lines[i]!.unitPrice} />
                      </Field>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}
        {canEditPayment ? (
          <div className="space-y-1.5">
            <div
              className="flex flex-wrap gap-4"
              role="radiogroup"
              aria-label={t('form.stepPayment')}
            >
              {(['full', 'credit', 'partial'] as const).map((option) => (
                <label key={option} className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name={fid('payment')}
                    checked={payment === option}
                    onChange={() => setPayment(option)}
                  />
                  {t(`form.payment.${option}`)}
                </label>
              ))}
            </div>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {payment === 'partial' ? (
                <Field
                  id={fid('paidAmount')}
                  label={t('form.paidAmount')}
                  error={errors.paidAmount}
                >
                  <input
                    id={fid('paidAmount')}
                    inputMode="numeric"
                    autoComplete="off"
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value)}
                    aria-invalid={Boolean(errors.paidAmount) || undefined}
                    aria-describedby={errors.paidAmount ? `${fid('paidAmount')}-error` : undefined}
                    className={inputClass}
                  />
                  <MoneyInWords value={paidAmount} />
                </Field>
              ) : null}
              {/* Money actually changes hands here (full or partial); full credit pays
                  nothing now, so there is no method to ask for. */}
              {payment !== 'credit' ? (
                <>
                  <Field
                    id={fid('method')}
                    label={t('form.paymentMethod')}
                    error={errors.paymentMethod}
                  >
                    <select
                      id={fid('method')}
                      value={chosenMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      aria-invalid={Boolean(errors.paymentMethod) || undefined}
                      aria-describedby={errors.paymentMethod ? `${fid('method')}-error` : undefined}
                      className={inputClass}
                    >
                      {(paymentMethods ?? []).map((m) => (
                        <option key={m} value={m}>
                          {methodLabel(m)}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <AccountField
                    id={fid('account')}
                    choice={account}
                    error={errors.paymentAccountId}
                  />
                </>
              ) : null}
            </div>
          </div>
        ) : null}
        {canCreate ? (
          <>
            <TextInput
              id={fid('reference')}
              label={t('supplierReference')}
              value={reference}
              onChange={setReference}
              error={errors.supplierReference}
              maxLength={PURCHASE_LIMITS.supplierReference}
            />
            <TextInput
              id={fid('note')}
              label={t('note')}
              value={note}
              onChange={setNote}
              error={errors.note}
              maxLength={PURCHASE_LIMITS.note}
            />
          </>
        ) : null}
        {canEdit ? (
          <ReasonInput
            id={fid('reason')}
            value={reason}
            onChange={setReason}
            error={errors.reason}
          />
        ) : null}
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={correct.isPending}>
            {tc('cancel')}
          </Button>
          <Button type="submit" disabled={correct.isPending} aria-busy={correct.isPending}>
            {correct.isPending ? t('correct.saving') : t('correct.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
