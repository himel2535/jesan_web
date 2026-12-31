'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useId, useRef, useState, type FormEvent } from 'react';
import { useCan } from '@/core/auth/can';
import { useErrorMessage } from '@/core/api/field-errors';
import type { Locale } from '@/core/i18n/config';
import { acceptsMoney, cleanMoneyInput, sameMoney } from '@/core/lib/money';
import { Button } from '@/core/ui/button';
import { formGrid } from '@/core/ui/form-layout';
import { Modal } from '@/core/ui/modal';
import { Field, describedBy, inputClass } from '@/core/ui/text-field';
import { Money } from '../master-data/shared/display';
import { MoneyInput, ReasonInput, reasonError } from '../master-data/shared/fields';
import { FormError } from '../master-data/shared/states';
import { useCreateOpeningBalance, useUpdateOpeningBalance } from './api';
import { fiscalMonths, fiscalYearLabel, fiscalYearOptions, monthLabel } from '../fiscal-period';
import type { OpeningBalance, OpeningBalanceInput, OpeningBalancePatch } from './types';

/** Non-negative quantity, up to 3 decimals; "0" (the API default) is a valid value here. */
const QUANTITY_PATTERN = /^\d{1,12}(\.\d{1,3})?$/;

const AMOUNT_FIELDS = [
  { key: 'purchaseAmount', kind: 'money' as const, permission: 'product.cost.view' },
  { key: 'purchaseQuantity', kind: 'quantity' as const },
  { key: 'salesAmount', kind: 'money' as const },
  { key: 'salesQuantity', kind: 'quantity' as const },
  { key: 'collectionAmount', kind: 'money' as const },
  { key: 'commissionAmount', kind: 'money' as const, permission: 'commission.view' },
  { key: 'expenseAmount', kind: 'money' as const },
] as const;

type FieldKey = (typeof AMOUNT_FIELDS)[number]['key'];
type Errors = Partial<Record<FieldKey | 'fiscalYear' | 'month' | 'reason', string>>;

const FIELDS = [...AMOUNT_FIELDS.map((f) => f.key), 'reason'] as const;

/**
 * Create (no `entry`) or edit a month's opening balance. `fiscalYear`/`month` are chosen only
 * when creating; the API never lets them move afterwards (docs/API.md §১৪-খ), so editing shows
 * them read-only. Editing requires a reason (3-500 chars); creating does not.
 */
export function EntryDialog({
  entry,
  defaultFiscalYear,
  onClose,
  onSaved,
  slug,
  businessId,
}: {
  entry: OpeningBalance | null;
  defaultFiscalYear: number;
  onClose: () => void;
  onSaved: (message: string) => void;
  slug: string;
  businessId: string;
}) {
  const t = useTranslations('dealership.openingBalances');
  const tCommon = useTranslations('dealership.common');
  const locale = useLocale() as Locale;
  const id = useId();
  const errorMessage = useErrorMessage();
  const canSeeCost = useCan('product.cost.view');
  const canSeeCommission = useCan('commission.view');
  const canSeeDue = useCan('customer.due.view');
  const create = useCreateOpeningBalance(slug, businessId);
  const update = useUpdateOpeningBalance(slug, businessId);
  const inFlight = useRef(false);

  const [fiscalYear, setFiscalYear] = useState(entry?.fiscalYear ?? defaultFiscalYear);
  const [month, setMonth] = useState(entry?.month ?? 7);
  const [values, setValues] = useState<Record<FieldKey, string>>({
    purchaseAmount: entry?.purchaseAmount ?? '',
    purchaseQuantity: entry?.purchaseQuantity ?? '',
    salesAmount: entry?.salesAmount ?? '',
    salesQuantity: entry?.salesQuantity ?? '',
    collectionAmount: entry?.collectionAmount ?? '',
    commissionAmount: entry?.commissionAmount ?? '',
    expenseAmount: entry?.expenseAmount ?? '',
  });
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const permissionGranted: Record<string, boolean> = {
    'product.cost.view': canSeeCost,
    'commission.view': canSeeCommission,
    'customer.due.view': canSeeDue,
  };
  const visibleFields = AMOUNT_FIELDS.filter((f) =>
    !('permission' in f) || f.permission === undefined ? true : permissionGranted[f.permission],
  );

  const setValue = (key: FieldKey, raw: string, kind: 'money' | 'quantity') => {
    const cleaned = kind === 'money' ? cleanMoneyInput(raw) : raw.replace(/[,\s]/g, '');
    setValues((prev) => ({ ...prev, [key]: cleaned }));
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;
    const found: Errors = {};
    for (const field of visibleFields) {
      const raw = values[field.key].trim();
      if (!raw) continue; // optional; the API defaults to "0"
      const ok =
        field.kind === 'money'
          ? acceptsMoney(raw, entry?.[field.key] as string | undefined)
          : QUANTITY_PATTERN.test(raw);
      if (!ok) found[field.key] = t(field.kind === 'money' ? 'amountInvalid' : 'quantityInvalid');
    }
    if (entry && reasonError(reason)) found.reason = tCommon('reasonRequired');
    setErrors(found);
    setServerError(null);
    if (Object.keys(found).length) return;

    inFlight.current = true;
    try {
      if (entry) {
        const patch: OpeningBalancePatch = { reason: reason.trim() };
        let changed = false;
        for (const field of visibleFields) {
          const next = values[field.key].trim() || '0';
          const prev = entry[field.key] ?? '0';
          const same = field.kind === 'money' ? sameMoney(next, prev) : next === prev;
          if (!same) {
            patch[field.key] = next;
            changed = true;
          }
        }
        if (!changed) {
          setServerError(tCommon('nothingToChange'));
          return;
        }
        await update.mutateAsync({ id: entry.id, patch });
        onSaved(t('updated'));
      } else {
        const input: OpeningBalanceInput = { fiscalYear, month };
        for (const field of visibleFields) {
          const raw = values[field.key].trim();
          if (raw) input[field.key] = raw;
        }
        await create.mutateAsync(input);
        onSaved(t('created'));
      }
    } catch (cause) {
      const split = errorMessage.split(cause, FIELDS);
      setErrors((prev) => ({ ...prev, ...split.fields }));
      setServerError(split.form);
    } finally {
      inFlight.current = false;
    }
  };

  const saving = create.isPending || update.isPending;
  const fiscalYears = fiscalYearOptions();
  const months = fiscalMonths();

  return (
    <Modal
      open
      onClose={() => (saving ? undefined : onClose())}
      title={entry ? t('editEntry') : t('newEntry')}
    >
      <form noValidate onSubmit={onSubmit} className="space-y-2.5">
        {entry ? (
          <div className="grid grid-cols-2 gap-1.5 text-sm">
            <div>
              <span className="block text-fg-muted">{t('fiscalYear')}</span>
              <span className="font-medium">{fiscalYearLabel(entry.fiscalYear, locale)}</span>
            </div>
            <div>
              <span className="block text-fg-muted">{t('month')}</span>
              <span className="font-medium">
                {monthLabel(entry.fiscalYear, entry.month, locale)}
              </span>
            </div>
            {canSeeDue && entry.dueAmount !== undefined ? (
              <div>
                <span className="block text-fg-muted">{t('dueAmount')}</span>
                <Money value={entry.dueAmount} className="font-medium" />
              </div>
            ) : null}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-1.5">
            <Field id={`${id}-fy`} label={t('fiscalYear')}>
              <select
                id={`${id}-fy`}
                value={fiscalYear}
                onChange={(e) => setFiscalYear(Number(e.target.value))}
                className={inputClass}
              >
                {fiscalYears.map((fy) => (
                  <option key={fy} value={fy}>
                    {fiscalYearLabel(fy, locale)}
                  </option>
                ))}
              </select>
            </Field>
            <Field id={`${id}-month`} label={t('month')}>
              <select
                id={`${id}-month`}
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className={inputClass}
              >
                {months.map((m) => (
                  <option key={m} value={m}>
                    {monthLabel(fiscalYear, m, locale)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        )}

        <div className={formGrid}>
          {visibleFields.map((field) =>
            field.kind === 'money' ? (
              <MoneyInput
                key={field.key}
                id={`${id}-${field.key}`}
                label={t(field.key)}
                value={values[field.key]}
                onChange={(v) => setValue(field.key, v, 'money')}
                error={errors[field.key]}
              />
            ) : (
              <Field
                key={field.key}
                id={`${id}-${field.key}`}
                label={t(field.key)}
                error={errors[field.key]}
              >
                <input
                  id={`${id}-${field.key}`}
                  type="text"
                  inputMode="decimal"
                  maxLength={16}
                  value={values[field.key]}
                  onChange={(e) => setValue(field.key, e.target.value, 'quantity')}
                  aria-invalid={Boolean(errors[field.key]) || undefined}
                  aria-describedby={describedBy(`${id}-${field.key}`, {
                    error: Boolean(errors[field.key]),
                  })}
                  className={inputClass}
                />
              </Field>
            ),
          )}
        </div>

        {entry ? (
          <ReasonInput
            id={`${id}-reason`}
            value={reason}
            onChange={setReason}
            error={errors.reason}
          />
        ) : null}

        <FormError message={serverError} />

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? tCommon('saving') : tCommon('save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
