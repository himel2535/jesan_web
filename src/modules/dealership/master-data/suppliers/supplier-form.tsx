'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState, type FormEvent } from 'react';
import { useErrorMessage } from '@/core/api/field-errors';
import { useCan } from '@/core/auth/can';
import {
  MONEY_PATTERN,
  SIGNED_MONEY_PATTERN,
  cleanMoneyInput,
  isNegativeMoney,
  sameMoney,
} from '@/core/lib/money';
import { normalizePhone } from '@/core/lib/phone';
import { Button } from '@/core/ui/button';
import { FormActions, FormCard, FormPanel, FormSection } from '@/core/ui/form-layout';
import { useSaveSupplier, type SupplierInput } from '../api';
import { Balance } from '../shared/display';
import {
  MoneyInput,
  ReasonInput,
  SensitiveSection,
  TextInput,
  reasonError,
} from '../shared/fields';
import { FormError, Notice } from '../shared/states';
import { useSupplierRequestTarget } from '../shared/correction';
import { RequestChangeButton } from '@/core/approvals/request-dialog';
import { LIMITS, type Supplier } from '../types';

const FIELDS = [
  'nameEn',
  'nameBn',
  'phone',
  'address',
  'openingBalance',
  'creditLimit',
  'reason',
] as const;
type FieldName = (typeof FIELDS)[number];

/**
 * Create (no `supplier`) or edit a supplier. Rules from jesan-api DTOs: English name required
 * (Bangla and phone optional), address ≤ 255. Opening due and credit limit need
 * `supplier.due.view` to see or set at creation, and `supplier.balance.edit` + a reason to
 * change afterwards (owner level). The API refuses a purchase whose unpaid part would take the
 * due above `creditLimit`.
 */
export function SupplierForm({
  slug,
  businessId,
  supplier,
}: {
  slug: string;
  businessId: string;
  supplier?: Supplier;
}) {
  const t = useTranslations('dealership');
  const errorMessage = useErrorMessage();
  const router = useRouter();
  const id = useId();
  const canSeeDue = useCan('supplier.due.view');
  const canEditBalance = useCan('supplier.balance.edit');
  const save = useSaveSupplier(slug, businessId);
  const isEdit = Boolean(supplier);
  // The due fields exist only with the permission, and on edit only if the API sent them.
  const showDue = canSeeDue && (!supplier || 'openingBalance' in supplier);

  const [values, setValues] = useState({
    nameEn: supplier?.nameEn ?? '',
    nameBn: supplier?.nameBn ?? '',
    phone: supplier?.phone ?? '',
    address: supplier?.address ?? '',
    openingBalance: supplier?.openingBalance ?? '',
    creditLimit: supplier?.creditLimit ?? '',
    reason: '',
  });
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const requestTarget = useSupplierRequestTarget(supplier);
  const inFlight = useRef(false);
  const set = (field: keyof typeof values) => (value: string) =>
    setValues((v) => ({ ...v, [field]: value }));

  const opening = cleanMoneyInput(values.openingBalance);
  const limit = cleanMoneyInput(values.creditLimit);
  const balanceChanged =
    isEdit &&
    showDue &&
    (!sameMoney(opening || '0', supplier?.openingBalance) ||
      !sameMoney(limit, supplier?.creditLimit ?? null));

  const validate = () => {
    const found: Partial<Record<FieldName, string>> = {};
    if (!values.nameEn.trim()) found.nameEn = t('common.required');
    if (values.phone.trim() && !normalizePhone(values.phone))
      found.phone = t('customers.phoneInvalid');
    const balancesEditable = !isEdit || canEditBalance;
    if (showDue && balancesEditable) {
      if (opening && !SIGNED_MONEY_PATTERN.test(opening))
        found.openingBalance = t('common.signedMoneyInvalid');
      if (limit && !MONEY_PATTERN.test(limit)) found.creditLimit = t('common.moneyInvalid');
    }
    if (balanceChanged && canEditBalance && reasonError(values.reason))
      found.reason = t('common.reasonRequired');
    return found;
  };

  /** Everything filled on create; only real changes on edit (cleared optional text → null). */
  const buildBody = (): SupplierInput => {
    const text = (v: string) => v.trim();
    if (!supplier) {
      const body: SupplierInput = { nameEn: text(values.nameEn) };
      if (text(values.nameBn)) body.nameBn = text(values.nameBn);
      if (text(values.phone)) body.phone = text(values.phone);
      if (text(values.address)) body.address = text(values.address);
      if (showDue && opening) body.openingBalance = opening;
      if (showDue && limit) body.creditLimit = limit;
      return body;
    }
    const body: SupplierInput = {};
    const optional = (v: string) => (text(v) ? text(v) : null);
    if (text(values.nameEn) !== supplier.nameEn) body.nameEn = text(values.nameEn);
    if (text(values.nameBn) !== supplier.nameBn) body.nameBn = text(values.nameBn);
    if (optional(values.phone) !== supplier.phone) body.phone = optional(values.phone);
    if (optional(values.address) !== supplier.address) body.address = optional(values.address);
    if (showDue && canEditBalance) {
      if (!sameMoney(opening || '0', supplier.openingBalance)) body.openingBalance = opening || '0';
      if (!sameMoney(limit, supplier.creditLimit ?? null)) body.creditLimit = limit || null;
      if (body.openingBalance !== undefined || body.creditLimit !== undefined)
        body.reason = values.reason.trim();
    }
    return body;
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;
    const found = validate();
    setErrors(found);
    setServerError(null);
    if (Object.keys(found).length) return;
    const body = buildBody();
    if (supplier && Object.keys(body).length === 0) {
      setServerError(t('common.nothingToChange'));
      return;
    }
    inFlight.current = true;
    try {
      const saved = await save.mutateAsync({ id: supplier?.id, body });
      router.push(
        `/b/${encodeURIComponent(slug)}/suppliers/${saved.id}?saved=${supplier ? 'updated' : 'created'}`,
      );
    } catch (error) {
      const split = errorMessage.split(error, FIELDS);
      setErrors(split.fields);
      setServerError(split.form);
      inFlight.current = false;
    }
  };

  const dueFields = (readOnly: boolean) => (
    <div className="grid gap-2.5 sm:grid-cols-2">
      <div className="space-y-1.5">
        <MoneyInput
          signed
          id={`${id}-opening`}
          label={t('suppliers.openingBalance')}
          hint={t('suppliers.openingBalanceHint')}
          value={values.openingBalance}
          onChange={set('openingBalance')}
          error={errors.openingBalance}
          readOnly={readOnly}
        />
        {opening && SIGNED_MONEY_PATTERN.test(opening) && isNegativeMoney(opening) ? (
          <Balance value={opening} />
        ) : null}
      </div>
      <MoneyInput
        id={`${id}-limit`}
        label={t('suppliers.creditLimit')}
        hint={t('suppliers.creditLimitHint')}
        value={values.creditLimit}
        onChange={set('creditLimit')}
        error={errors.creditLimit}
        readOnly={readOnly}
      />
    </div>
  );

  return (
    <FormCard onSubmit={onSubmit}>
      <FormError message={serverError} />
      <Notice>{sent}</Notice>
      <FormPanel>
        <FormSection>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <TextInput
              id={`${id}-en`}
              label={t('common.nameEn')}
              value={values.nameEn}
              onChange={set('nameEn')}
              error={errors.nameEn}
              maxLength={LIMITS.name}
              required
            />
            <TextInput
              id={`${id}-bn`}
              label={t('common.nameBn')}
              value={values.nameBn}
              onChange={set('nameBn')}
              error={errors.nameBn}
              maxLength={LIMITS.name}
            />
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <TextInput
              id={`${id}-phone`}
              label={t('common.phone')}
              hint={t('customers.phoneHint')}
              value={values.phone}
              onChange={set('phone')}
              error={errors.phone}
              type="tel"
              inputMode="tel"
              maxLength={LIMITS.phone}
            />
            <TextInput
              id={`${id}-address`}
              label={t('common.address')}
              value={values.address}
              onChange={set('address')}
              error={errors.address}
              maxLength={LIMITS.address}
            />
          </div>
        </FormSection>

        {showDue || (isEdit && requestTarget) ? (
          <FormSection>
            {showDue ? (
              isEdit ? (
                <SensitiveSection
                  editable={canEditBalance}
                  requestSlot={
                    requestTarget ? (
                      <RequestChangeButton slug={slug} target={requestTarget} onSent={setSent} />
                    ) : null
                  }
                >
                  {dueFields(!canEditBalance)}
                  {canEditBalance && balanceChanged ? (
                    <ReasonInput
                      id={`${id}-reason`}
                      value={values.reason}
                      onChange={set('reason')}
                      error={errors.reason}
                    />
                  ) : null}
                </SensitiveSection>
              ) : (
                dueFields(false)
              )
            ) : isEdit && requestTarget ? (
              <SensitiveSection
                editable={false}
                requestSlot={
                  <RequestChangeButton slug={slug} target={requestTarget} onSent={setSent} />
                }
              >
                {null}
              </SensitiveSection>
            ) : null}
          </FormSection>
        ) : null}
      </FormPanel>

      <FormActions>
        <Button type="submit" size="lg" disabled={save.isPending} aria-busy={save.isPending}>
          {save.isPending ? t('common.saving') : isEdit ? t('common.save') : t('common.create')}
        </Button>
        <Button
          variant="secondary"
          size="lg"
          onClick={() => router.back()}
          disabled={save.isPending}
        >
          {t('common.cancel')}
        </Button>
      </FormActions>
    </FormCard>
  );
}
