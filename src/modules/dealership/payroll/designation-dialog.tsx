'use client';

import { useTranslations } from 'next-intl';
import { useId, useRef, useState, type FormEvent } from 'react';
import { useErrorMessage } from '@/core/api/field-errors';
import { toLatinDigits } from '@/core/lib/phone';
import { Button } from '@/core/ui/button';
import { Modal } from '@/core/ui/modal';
import { TextInput } from '../master-data/shared/fields';
import { FormError } from '../master-data/shared/states';
import { useSaveDesignation } from './api';
import { LIMITS, type Designation, type DesignationPatch } from './types';

const FIELDS = ['nameEn', 'nameBn', 'sortOrder'] as const;
type Errors = Partial<Record<(typeof FIELDS)[number], string>>;

/** Add (no `designation`) or rename a designation. A designation carries no money. */
export function DesignationDialog({
  designation,
  onClose,
  onSaved,
  slug,
  businessId,
}: {
  designation: Designation | null;
  onClose: () => void;
  onSaved: (message: string) => void;
  slug: string;
  businessId: string;
}) {
  const t = useTranslations('dealership.payroll.designations');
  const te = useTranslations('dealership.expenses.categories');
  const tc = useTranslations('dealership.common');
  const errorMessage = useErrorMessage();
  const id = useId();
  const save = useSaveDesignation(slug, businessId);
  const [nameEn, setNameEn] = useState(designation?.nameEn ?? '');
  const [nameBn, setNameBn] = useState(designation?.nameBn ?? '');
  const [sortOrder, setSortOrder] = useState(designation ? String(designation.sortOrder) : '');
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;
    const en = nameEn.trim();
    const bn = nameBn.trim();
    const order = toLatinDigits(sortOrder.trim());
    const found: Errors = {};
    if (!en) found.nameEn = tc('required');
    if (!bn) found.nameBn = tc('required');
    if (order && !/^\d+$/.test(order)) found.sortOrder = te('sortOrderInvalid');
    setErrors(found);
    setServerError(null);
    if (Object.keys(found).length) return;

    const body: DesignationPatch = {};
    if (!designation || en !== designation.nameEn) body.nameEn = en;
    if (!designation || bn !== designation.nameBn) body.nameBn = bn;
    if (order && (!designation || Number(order) !== designation.sortOrder))
      body.sortOrder = Number(order);
    if (designation && Object.keys(body).length === 0) {
      setServerError(tc('nothingToChange'));
      return;
    }

    inFlight.current = true;
    try {
      await save.mutateAsync({ id: designation?.id, body });
      onSaved(t('saved'));
      onClose();
    } catch (error) {
      const split = errorMessage.split(error, FIELDS);
      setErrors(split.fields);
      setServerError(split.form);
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <Modal
      open
      onClose={() => (save.isPending ? undefined : onClose())}
      title={designation ? t('editTitle', { name: designation.nameEn }) : t('newTitle')}
    >
      <form noValidate onSubmit={onSubmit} className="space-y-2.5">
        <FormError message={serverError} />
        <TextInput
          id={`${id}-en`}
          label={tc('nameEn')}
          value={nameEn}
          onChange={setNameEn}
          error={errors.nameEn}
          maxLength={LIMITS.designationName}
          required
        />
        <TextInput
          id={`${id}-bn`}
          label={tc('nameBn')}
          value={nameBn}
          onChange={setNameBn}
          error={errors.nameBn}
          maxLength={LIMITS.designationName}
          required
        />
        <TextInput
          id={`${id}-order`}
          label={te('sortOrder')}
          hint={te('sortOrderHint')}
          value={sortOrder}
          onChange={setSortOrder}
          error={errors.sortOrder}
          inputMode="numeric"
          maxLength={5}
        />
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            {tc('cancel')}
          </Button>
          <Button type="submit" disabled={save.isPending} aria-busy={save.isPending}>
            {save.isPending ? tc('saving') : designation ? tc('save') : tc('create')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
