'use client';

import { useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
import { useErrorMessage } from '@/core/api/field-errors';
import { MONEY_PATTERN, cleanMoneyInput, sameMoney } from '@/core/lib/money';
import { ConfirmDialog } from '@/core/ui/confirm-dialog';
import { Field, inputClass } from '@/core/ui/text-field';
import { MoneyInput, ReasonInput, reasonError } from '../master-data/shared/fields';
import { useSetSalary } from './api';
import type { Employee } from './types';

/**
 * Setting the agreed pay (`employee.salary.edit`): a money correction, so a reason is required and
 * the API writes a history row with what it was before. The day it starts from may be backdated;
 * left empty it is today in the business's time zone.
 */
export function SetSalaryDialog({
  slug,
  businessId,
  employee,
  open,
  onClose,
  onSaved,
}: {
  slug: string;
  businessId: string;
  employee: Employee;
  open: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const t = useTranslations('dealership.payroll.setSalary');
  const tp = useTranslations('dealership.payroll');
  const tc = useTranslations('dealership.common');
  const id = useId();
  const errorMessage = useErrorMessage();
  const save = useSetSalary(slug, businessId);
  const [amount, setAmount] = useState(employee.monthlySalary ?? '');
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const clean = cleanMoneyInput(amount);

  const close = () => {
    setErrors({});
    setFormError(null);
    onClose();
  };

  const confirm = async () => {
    if (inFlight.current) return;
    const found: Record<string, string | undefined> = {};
    if (!clean || !MONEY_PATTERN.test(clean)) found['monthlySalary'] = tc('moneyInvalid');
    else if (sameMoney(clean, employee.monthlySalary)) found['monthlySalary'] = t('same');
    if (reasonError(reason)) found['reason'] = tc('reasonRequired');
    setErrors(found);
    setFormError(null);
    if (Object.values(found).some(Boolean)) return;

    inFlight.current = true;
    try {
      await save.mutateAsync({
        id: employee.id,
        body: {
          monthlySalary: clean,
          reason: reason.trim(),
          ...(effectiveFrom ? { effectiveFrom } : {}),
        },
      });
      setReason('');
      onSaved(t('done'));
      close();
    } catch (error) {
      const split = errorMessage.split(error, ['monthlySalary', 'effectiveFrom', 'reason']);
      setErrors(split.fields);
      setFormError(split.form);
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <ConfirmDialog
      open={open}
      title={t('title', { name: employee.name })}
      confirmLabel={t('save')}
      cancelLabel={tc('cancel')}
      pending={save.isPending}
      pendingLabel={tc('saving')}
      error={formError}
      onCancel={close}
      onConfirm={() => void confirm()}
    >
      <div className="space-y-2.5">
        <p className="text-fg-muted">{t('intro')}</p>
        <MoneyInput
          id={`${id}-amount`}
          label={tp('monthlySalary')}
          value={amount}
          onChange={setAmount}
          error={errors['monthlySalary']}
        />
        <Field
          id={`${id}-from`}
          label={t('effectiveFrom')}
          hint={t('effectiveFromHint')}
          error={errors['effectiveFrom']}
        >
          <input
            id={`${id}-from`}
            type="date"
            value={effectiveFrom}
            onChange={(e) => setEffectiveFrom(e.target.value)}
            className={inputClass}
          />
        </Field>
        <ReasonInput
          id={`${id}-reason`}
          value={reason}
          onChange={setReason}
          error={errors['reason']}
        />
      </div>
    </ConfirmDialog>
  );
}
