'use client';

import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { useErrorMessage } from '@/core/api/field-errors';
import { useCan } from '@/core/auth/can';
import { localizedName } from '@/core/auth/types';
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
import { Field, inputClass } from '@/core/ui/text-field';
import {
  useAreas,
  useSaveCustomer,
  useTerritoryScope,
  useTerritoryTree,
  type CustomerInput,
} from '../api';
import { AreaDialog } from '../areas/area-dialog';
import { Balance } from '../shared/display';
import {
  MoneyInput,
  ReasonInput,
  SensitiveSection,
  TextInput,
  reasonError,
} from '../shared/fields';
import { FormError, Notice } from '../shared/states';
import { useCustomerRequestTarget } from '../shared/correction';
import { RequestChangeButton } from '@/core/approvals/request-dialog';
import { LIMITS, type Area, type Customer } from '../types';

const FIELDS = [
  'nameEn',
  'nameBn',
  'phone',
  'address',
  'areaId',
  'routeId',
  'marketId',
  'openingBalance',
  'creditLimit',
  'reason',
] as const;
type FieldName = (typeof FIELDS)[number];

/**
 * Create (no `customer`) or edit a customer. Rules from jesan-api DTOs: English name required
 * (Bangla optional), phone required and unique in the business, address ≤ 255. The area is chosen
 * from the business's areas (a new one can be added inline with `territory.manage`); with
 * `territory.view` a route in that area and a market on that route follow (both optional; a new
 * area clears them, as the API does). A salesman (no `territory.all`, `GET territory-scope`)
 * chooses among their own areas only, and must choose one. Opening
 * due and credit limit need `customer.due.view` to see or set at creation, and
 * `customer.balance.edit` + a reason to change afterwards (owner level).
 */
export function CustomerForm({
  slug,
  businessId,
  customer,
}: {
  slug: string;
  businessId: string;
  customer?: Customer;
}) {
  const t = useTranslations('dealership');
  const errorMessage = useErrorMessage();
  const locale = useLocale();
  const router = useRouter();
  const id = useId();
  const canSeeDue = useCan('customer.due.view');
  const canEditBalance = useCan('customer.balance.edit');
  const canManageAreas = useCan('territory.manage');
  const canSeeTree = useCan('territory.view');
  const areas = useAreas(slug, businessId, 'true');
  // A salesman works in their own areas only: the API refuses others and a customer without one.
  const scope = useTerritoryScope(slug, businessId);
  const ownAreasOnly = scope.data?.all === false;
  const tree = useTerritoryTree(slug, businessId, 'all', canSeeTree);
  const save = useSaveCustomer(slug, businessId);
  const isEdit = Boolean(customer);
  // The due fields exist only with the permission, and on edit only if the API sent them.
  const showDue = canSeeDue && (!customer || 'openingBalance' in customer);

  const [creatingArea, setCreatingArea] = useState(false);
  // An area made from this form is shown at once, before the refreshed list arrives.
  const [madeHere, setMadeHere] = useState<Area[]>([]);
  const [values, setValues] = useState({
    nameEn: customer?.nameEn ?? '',
    nameBn: customer?.nameBn ?? '',
    phone: customer?.phone ?? '',
    address: customer?.address ?? '',
    areaId: customer?.area?.id ?? '',
    routeId: customer?.route?.id ?? '',
    marketId: customer?.market?.id ?? '',
    openingBalance: customer?.openingBalance ?? '',
    creditLimit: customer?.creditLimit ?? '',
    reason: '',
  });
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const requestTarget = useCustomerRequestTarget(customer);
  const inFlight = useRef(false);
  const set = (field: keyof typeof values) => (value: string) =>
    setValues((v) => ({ ...v, [field]: value }));

  // On edit the customer's current area stays selectable even if it has been deactivated since.
  const areaOptions = useMemo(() => {
    const fetched = areas.data ?? [];
    const all = [...fetched, ...madeHere.filter((m) => !fetched.some((a) => a.id === m.id))];
    const own = scope.data && !scope.data.all ? new Set(scope.data.areaIds) : null;
    const list = own ? all.filter((a) => own.has(a.id)) : all;
    if (customer?.area && !list.some((a) => a.id === customer.area!.id)) {
      return [{ ...customer.area }, ...list];
    }
    return list;
  }, [areas.data, madeHere, customer, scope.data]);

  // Active routes of the chosen area and markets of the chosen route, plus the customer's own
  // even if switched off since (the API keeps a level it already had).
  const routeOptions = (tree.data?.routes ?? []).filter(
    (r) => r.areaId === values.areaId && (r.isActive || r.id === customer?.route?.id),
  );
  const marketOptions = (tree.data?.markets ?? []).filter(
    (m) =>
      values.routeId !== '' &&
      m.routeId === values.routeId &&
      (m.isActive || m.id === customer?.market?.id),
  );

  const opening = cleanMoneyInput(values.openingBalance);
  const limit = cleanMoneyInput(values.creditLimit);
  const balanceChanged =
    isEdit &&
    showDue &&
    (!sameMoney(opening || '0', customer?.openingBalance) ||
      !sameMoney(limit, customer?.creditLimit ?? null));

  const validate = () => {
    const found: Partial<Record<FieldName, string>> = {};
    if (!values.nameEn.trim()) found.nameEn = t('common.required');
    if (!values.phone.trim()) found.phone = t('common.required');
    else if (!normalizePhone(values.phone)) found.phone = t('customers.phoneInvalid');
    if (ownAreasOnly && !values.areaId) found.areaId = t('common.required');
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
  const buildBody = (): CustomerInput => {
    const text = (v: string) => v.trim();
    if (!customer) {
      const body: CustomerInput = { nameEn: text(values.nameEn), phone: text(values.phone) };
      if (text(values.nameBn)) body.nameBn = text(values.nameBn);
      if (text(values.address)) body.address = text(values.address);
      if (values.areaId) body.areaId = values.areaId;
      if (values.routeId) body.routeId = values.routeId;
      if (values.marketId) body.marketId = values.marketId;
      if (showDue && opening) body.openingBalance = opening;
      if (showDue && limit) body.creditLimit = limit;
      return body;
    }
    const body: CustomerInput = {};
    const optional = (v: string) => (text(v) ? text(v) : null);
    if (text(values.nameEn) !== customer.nameEn) body.nameEn = text(values.nameEn);
    if (optional(values.nameBn) !== customer.nameBn) body.nameBn = optional(values.nameBn);
    if (normalizePhone(values.phone) !== customer.phone) body.phone = text(values.phone);
    if (optional(values.address) !== customer.address) body.address = optional(values.address);
    if (values.areaId !== (customer.area?.id ?? '')) body.areaId = values.areaId || null;
    if (values.routeId !== (customer.route?.id ?? '')) body.routeId = values.routeId || null;
    if (values.marketId !== (customer.market?.id ?? '')) body.marketId = values.marketId || null;
    if (showDue && canEditBalance) {
      if (!sameMoney(opening || '0', customer.openingBalance)) body.openingBalance = opening || '0';
      if (!sameMoney(limit, customer.creditLimit ?? null)) body.creditLimit = limit || null;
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
    if (customer && Object.keys(body).length === 0) {
      setServerError(t('common.nothingToChange'));
      return;
    }
    inFlight.current = true;
    try {
      const saved = await save.mutateAsync({ id: customer?.id, body });
      router.push(
        `/b/${encodeURIComponent(slug)}/customers/${saved.id}?saved=${customer ? 'updated' : 'created'}`,
      );
    } catch (error) {
      // By the API's stable code (docs/API.md §11): field errors under their field.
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
          label={t('customers.openingBalance')}
          hint={t('customers.openingBalanceHint')}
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
        label={t('customers.creditLimit')}
        hint={t('customers.creditLimitHint')}
        value={values.creditLimit}
        onChange={set('creditLimit')}
        error={errors.creditLimit}
        readOnly={readOnly}
      />
    </div>
  );

  return (
    <>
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
                required
              />
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <Field id={`${id}-area`} label={t('common.area')} error={errors.areaId}>
                    <select
                      id={`${id}-area`}
                      value={values.areaId}
                      onChange={(e) => {
                        const areaId = e.target.value;
                        // A new area clears the route and market below it (the API does the same).
                        setValues((v) => ({ ...v, areaId, routeId: '', marketId: '' }));
                      }}
                      aria-invalid={Boolean(errors.areaId) || undefined}
                      aria-describedby={errors.areaId ? `${id}-area-error` : undefined}
                      required={ownAreasOnly}
                      className={inputClass}
                    >
                      <option value="">
                        {ownAreasOnly ? t('territory.choose') : t('areas.none')}
                      </option>
                      {areaOptions.map((a) => (
                        <option key={a.id} value={a.id}>
                          {localizedName(a, locale)}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                {canManageAreas ? (
                  <Button
                    variant="secondary"
                    onClick={() => setCreatingArea(true)}
                    className="mt-7"
                  >
                    {t('areas.newInline')}
                  </Button>
                ) : null}
              </div>
              {canSeeTree && (routeOptions.length > 0 || values.routeId) ? (
                <Field
                  id={`${id}-route`}
                  label={t('territory.level', { level: 'route' })}
                  error={errors.routeId}
                >
                  <select
                    id={`${id}-route`}
                    value={values.routeId}
                    onChange={(e) => {
                      const routeId = e.target.value;
                      setValues((v) => ({ ...v, routeId, marketId: '' }));
                    }}
                    aria-invalid={Boolean(errors.routeId) || undefined}
                    aria-describedby={errors.routeId ? `${id}-route-error` : undefined}
                    className={inputClass}
                  >
                    <option value="">{t('territory.noParent')}</option>
                    {routeOptions.map((r) => (
                      <option key={r.id} value={r.id}>
                        {localizedName(r, locale)}
                      </option>
                    ))}
                  </select>
                </Field>
              ) : null}
              {canSeeTree && (marketOptions.length > 0 || values.marketId) ? (
                <Field
                  id={`${id}-market`}
                  label={t('territory.level', { level: 'market' })}
                  error={errors.marketId}
                >
                  <select
                    id={`${id}-market`}
                    value={values.marketId}
                    onChange={(e) => set('marketId')(e.target.value)}
                    aria-invalid={Boolean(errors.marketId) || undefined}
                    aria-describedby={errors.marketId ? `${id}-market-error` : undefined}
                    className={inputClass}
                  >
                    <option value="">{t('territory.noParent')}</option>
                    {marketOptions.map((m) => (
                      <option key={m.id} value={m.id}>
                        {localizedName(m, locale)}
                      </option>
                    ))}
                  </select>
                </Field>
              ) : null}
            </div>
            <TextInput
              id={`${id}-address`}
              label={t('common.address')}
              value={values.address}
              onChange={set('address')}
              error={errors.address}
              maxLength={LIMITS.address}
            />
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
      {creatingArea ? (
        <AreaDialog
          area={null}
          onClose={() => setCreatingArea(false)}
          onSaved={(_message, created) => {
            setMadeHere((list) => [...list, created]);
            setValues((v) => ({ ...v, areaId: created.id, routeId: '', marketId: '' }));
            setErrors((e) => ({ ...e, areaId: undefined }));
          }}
          slug={slug}
          businessId={businessId}
        />
      ) : null}
    </>
  );
}
