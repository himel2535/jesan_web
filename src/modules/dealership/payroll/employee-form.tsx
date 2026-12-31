'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { useErrorMessage } from '@/core/api/field-errors';
import { useCan } from '@/core/auth/can';
import { MONEY_PATTERN, cleanMoneyInput } from '@/core/lib/money';
import { normalizePhone } from '@/core/lib/phone';
import { Button } from '@/core/ui/button';
import { FormActions, FormCard, FormPanel, FormSection, formGrid } from '@/core/ui/form-layout';
import { Field, inputClass } from '@/core/ui/text-field';
import { useNameOf } from '../master-data/shared/display';
import { MoneyInput, TextInput } from '../master-data/shared/fields';
import { FormError, Notice } from '../master-data/shared/states';
import { useDesignations, useSaveEmployee } from './api';
import { LIMITS, type Employee, type EmployeeInput, type EmployeePatch } from './types';

const FIELDS = [
  'name',
  'designationId',
  'phone',
  'monthlySalary',
  'joiningDate',
  'address',
  'nid',
  'note',
] as const;
type FieldName = (typeof FIELDS)[number];

/**
 * Add a person (no `employee`) or change their details. Rules from jesan-api's DTOs: the name and
 * a designation are required, the phone is unique in the business, and the joining date defaults
 * to today.
 *
 * The pay is only on the CREATE form, and only for someone who may see pay — afterwards it is a
 * money correction with its own reason and its own history row, so it lives on the person's page
 * (`POST employees/:id/salary`), never in this form.
 */
export function EmployeeForm({
  slug,
  businessId,
  employee,
}: {
  slug: string;
  businessId: string;
  employee?: Employee;
}) {
  const t = useTranslations('dealership.payroll');
  const tc = useTranslations('dealership.common');
  const errorMessage = useErrorMessage();
  const nameOf = useNameOf();
  const router = useRouter();
  const id = useId();
  const canSeeSalary = useCan('employee.salary.view');
  const designations = useDesignations(slug, businessId, 'true');
  const save = useSaveEmployee(slug, businessId);
  const isEdit = Boolean(employee);
  // Pay is set here only when a person is added; later it goes through its own endpoint.
  const showSalary = canSeeSalary && !isEdit;

  const [values, setValues] = useState({
    name: employee?.name ?? '',
    designationId: employee?.designation.id ?? '',
    phone: employee?.phone ?? '',
    monthlySalary: '',
    joiningDate: employee?.joiningDate ?? '',
    address: employee?.address ?? '',
    nid: employee?.nid ?? '',
    note: employee?.note ?? '',
  });
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const set = (field: keyof typeof values) => (value: string) =>
    setValues((v) => ({ ...v, [field]: value }));

  // On edit the person's own designation stays selectable even if it was turned off since.
  const designationOptions = useMemo(() => {
    const list = designations.data ?? [];
    const own = employee?.designation;
    return own && !list.some((d) => d.id === own.id)
      ? [
          {
            ...own,
            sortOrder: 0,
            isActive: false,
            employeeCount: 0,
            version: 1,
            createdAt: '',
            updatedAt: '',
          },
          ...list,
        ]
      : list;
  }, [designations.data, employee]);

  const salary = cleanMoneyInput(values.monthlySalary);

  const validate = () => {
    const found: Partial<Record<FieldName, string>> = {};
    if (!values.name.trim()) found.name = tc('required');
    if (!values.designationId) found.designationId = t('designationRequired');
    if (values.phone.trim() && !normalizePhone(values.phone)) found.phone = t('phoneInvalid');
    if (showSalary && salary && !MONEY_PATTERN.test(salary)) {
      found.monthlySalary = tc('moneyInvalid');
    }
    return found;
  };

  /** Everything filled on create; on edit only what really changed (cleared text → null). */
  const buildBody = (): EmployeeInput | EmployeePatch => {
    const text = (v: string) => v.trim();
    if (!employee) {
      const body: EmployeeInput = {
        name: text(values.name),
        designationId: values.designationId,
      };
      if (text(values.phone)) body.phone = text(values.phone);
      if (showSalary && salary) body.monthlySalary = salary;
      if (values.joiningDate) body.joiningDate = values.joiningDate;
      if (text(values.address)) body.address = text(values.address);
      if (text(values.nid)) body.nid = text(values.nid);
      if (text(values.note)) body.note = text(values.note);
      return body;
    }
    const body: EmployeePatch = {};
    const optional = (v: string) => (text(v) ? text(v) : null);
    if (text(values.name) !== employee.name) body.name = text(values.name);
    if (normalizePhone(values.phone) !== employee.phone) body.phone = optional(values.phone);
    if (values.designationId !== employee.designation.id) body.designationId = values.designationId;
    if (optional(values.address) !== employee.address) body.address = optional(values.address);
    if (optional(values.nid) !== employee.nid) body.nid = optional(values.nid);
    if (optional(values.note) !== employee.note) body.note = optional(values.note);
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
    if (employee && Object.keys(body).length === 0) {
      setServerError(tc('nothingToChange'));
      return;
    }
    inFlight.current = true;
    try {
      const saved = await save.mutateAsync({ id: employee?.id, body });
      router.push(
        `/b/${encodeURIComponent(slug)}/employees/${saved.id}?saved=${employee ? 'updated' : 'created'}`,
      );
    } catch (error) {
      // By the API's stable code (docs/API.md §১৪-ছ): field errors under their field.
      const split = errorMessage.split(error, FIELDS);
      setErrors(split.fields);
      setServerError(split.form);
      inFlight.current = false;
    }
  };

  return (
    <FormCard onSubmit={onSubmit}>
      <FormError message={serverError} />
      <FormPanel>
        <FormSection>
          <div className={formGrid}>
            <TextInput
              id={`${id}-name`}
              label={tc('name')}
              value={values.name}
              onChange={set('name')}
              error={errors.name}
              maxLength={LIMITS.name}
              required
            />
            <Field id={`${id}-designation`} label={t('designation')} error={errors.designationId}>
              <select
                id={`${id}-designation`}
                value={values.designationId}
                onChange={(e) => set('designationId')(e.target.value)}
                aria-invalid={Boolean(errors.designationId) || undefined}
                required
                className={inputClass}
              >
                <option value="">{t('designationChoose')}</option>
                {designationOptions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {nameOf(d)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className={formGrid}>
            <TextInput
              id={`${id}-phone`}
              label={tc('phone')}
              value={values.phone}
              onChange={set('phone')}
              error={errors.phone}
              type="tel"
              inputMode="tel"
              maxLength={LIMITS.phone}
            />
            <Field id={`${id}-joining`} label={t('joiningDate')} error={errors.joiningDate}>
              <input
                id={`${id}-joining`}
                type="date"
                value={values.joiningDate}
                onChange={(e) => set('joiningDate')(e.target.value)}
                className={inputClass}
              />
            </Field>
          </div>
          {showSalary ? (
            <MoneyInput
              id={`${id}-salary`}
              label={t('monthlySalary')}
              hint={t('monthlySalaryHint')}
              value={values.monthlySalary}
              onChange={set('monthlySalary')}
              error={errors.monthlySalary}
            />
          ) : null}
          <div className={formGrid}>
            <TextInput
              id={`${id}-nid`}
              label={t('nid')}
              value={values.nid}
              onChange={set('nid')}
              error={errors.nid}
              maxLength={LIMITS.nid}
            />
            <TextInput
              id={`${id}-address`}
              label={tc('address')}
              value={values.address}
              onChange={set('address')}
              error={errors.address}
              maxLength={LIMITS.address}
            />
          </div>
          <TextInput
            id={`${id}-note`}
            label={t('note')}
            value={values.note}
            onChange={set('note')}
            error={errors.note}
            maxLength={LIMITS.note}
          />
          {!canSeeSalary && !isEdit ? <Notice>{t('form.salaryNeedsPermission')}</Notice> : null}
        </FormSection>
      </FormPanel>

      <FormActions>
        <Button type="submit" size="lg" disabled={save.isPending} aria-busy={save.isPending}>
          {save.isPending ? tc('saving') : isEdit ? tc('save') : tc('create')}
        </Button>
        <Button
          variant="secondary"
          size="lg"
          onClick={() => router.back()}
          disabled={save.isPending}
        >
          {tc('cancel')}
        </Button>
      </FormActions>
    </FormCard>
  );
}
