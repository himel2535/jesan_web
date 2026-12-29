'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useId, useRef, useState, type FormEvent } from 'react';
import { useErrorMessage } from '@/core/api/field-errors';
import { useCan } from '@/core/auth/can';
import { localizedName } from '@/core/auth/types';
import { toLatinDigits } from '@/core/lib/phone';
import { Button } from '@/core/ui/button';
import { Modal } from '@/core/ui/modal';
import { Field, inputClass } from '@/core/ui/text-field';
import { useSaveArea, useTerritoryTree, type AreaPatch } from '../api';
import { TextInput } from '../shared/fields';
import { FormError } from '../shared/states';
import { LIMITS, type Area } from '../types';

const FIELDS = ['nameEn', 'nameBn', 'sortOrder', 'territoryId'] as const;
type Errors = Partial<Record<(typeof FIELDS)[number], string>>;

/**
 * Create (no `area`) or edit names, order and territory (optional; with `territory.view` and
 * when the business has territories). Status is changed with its own dialog.
 */
export function AreaDialog({
  area,
  onClose,
  onSaved,
  slug,
  businessId,
}: {
  area: Area | null;
  onClose: () => void;
  /** Gets the saved area too, so a caller (the customer form) can select a new one at once. */
  onSaved: (message: string, saved: Area) => void;
  slug: string;
  businessId: string;
}) {
  const t = useTranslations('dealership');
  const locale = useLocale();
  const errorMessage = useErrorMessage();
  const id = useId();
  const save = useSaveArea(slug, businessId);
  const canSeeTree = useCan('territory.view');
  const tree = useTerritoryTree(slug, businessId, 'all', canSeeTree);
  const [territoryId, setTerritoryId] = useState(area?.territoryId ?? '');
  // Active territories, plus the area's own even if switched off since.
  const territories = (tree.data?.territories ?? []).filter(
    (item) => item.isActive || item.id === area?.territoryId,
  );
  const [nameEn, setNameEn] = useState(area?.nameEn ?? '');
  const [nameBn, setNameBn] = useState(area?.nameBn ?? '');
  const [sortOrder, setSortOrder] = useState(area ? String(area.sortOrder) : '');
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
    if (!en) found.nameEn = t('common.required');
    if (!bn) found.nameBn = t('common.required');
    if (order && (!/^\d+$/.test(order) || Number(order) > LIMITS.sortOrderMax)) {
      found.sortOrder = t('areas.sortOrderInvalid');
    }
    setErrors(found);
    setServerError(null);
    if (Object.keys(found).length) return;

    const body: AreaPatch = {};
    if (!area || en !== area.nameEn) body.nameEn = en;
    if (!area || bn !== area.nameBn) body.nameBn = bn;
    if (order && (!area || Number(order) !== area.sortOrder)) body.sortOrder = Number(order);
    if (!area && territoryId) body.territoryId = territoryId;
    if (area && territoryId !== (area.territoryId ?? '')) body.territoryId = territoryId || null;
    if (area && Object.keys(body).length === 0) {
      setServerError(t('common.nothingToChange'));
      return;
    }

    inFlight.current = true;
    try {
      const saved = await save.mutateAsync({ id: area?.id, body });
      onSaved(area ? t('common.saved') : t('common.created'), saved);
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
      title={area ? t('areas.editTitle', { name: area.nameEn }) : t('areas.newTitle')}
    >
      <form noValidate onSubmit={onSubmit} className="space-y-2.5">
        <FormError message={serverError} />
        {territories.length > 0 ? (
          <Field
            id={`${id}-territory`}
            label={t('territory.level', { level: 'territory' })}
            hint={t('territory.parentOptional')}
            error={errors.territoryId}
          >
            <select
              id={`${id}-territory`}
              value={territoryId}
              onChange={(e) => setTerritoryId(e.target.value)}
              aria-invalid={Boolean(errors.territoryId) || undefined}
              aria-describedby={
                errors.territoryId ? `${id}-territory-error` : `${id}-territory-hint`
              }
              className={inputClass}
            >
              <option value="">{t('territory.noParent')}</option>
              {territories.map((item) => (
                <option key={item.id} value={item.id}>
                  {localizedName(item, locale)}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        <TextInput
          id={`${id}-en`}
          label={t('common.nameEn')}
          value={nameEn}
          onChange={setNameEn}
          error={errors.nameEn}
          maxLength={LIMITS.name}
          required
        />
        <TextInput
          id={`${id}-bn`}
          label={t('common.nameBn')}
          value={nameBn}
          onChange={setNameBn}
          error={errors.nameBn}
          maxLength={LIMITS.name}
          required
        />
        <TextInput
          id={`${id}-order`}
          label={t('areas.sortOrder')}
          hint={t('areas.sortOrderHint')}
          value={sortOrder}
          onChange={setSortOrder}
          error={errors.sortOrder}
          inputMode="numeric"
          maxLength={5}
        />
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={save.isPending} aria-busy={save.isPending}>
            {save.isPending ? t('common.saving') : area ? t('common.save') : t('common.create')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
