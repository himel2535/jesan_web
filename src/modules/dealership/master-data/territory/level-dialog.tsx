'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useId, useRef, useState, type FormEvent } from 'react';
import { useErrorMessage } from '@/core/api/field-errors';
import { localizedName } from '@/core/auth/types';
import { toLatinDigits } from '@/core/lib/phone';
import { Button } from '@/core/ui/button';
import { Modal } from '@/core/ui/modal';
import { Field, inputClass } from '@/core/ui/text-field';
import { useSaveArea, useSaveLevel, type AreaPatch, type LevelPatch, type TreeLevel } from '../api';
import { TextInput } from '../shared/fields';
import { FormError } from '../shared/states';
import { LIMITS, type TerritoryLevel, type TerritoryTree, type TreeNode } from '../types';
import { PARENT, PARENT_REQUIRED, nodesOf, parentIdOf } from './tree';

const FIELDS = [
  'nameEn',
  'nameBn',
  'sortOrder',
  'zoneId',
  'territoryId',
  'areaId',
  'routeId',
] as const;
type Errors = Partial<Record<(typeof FIELDS)[number], string>>;

export interface SavedNode {
  id: string;
  nameEn: string;
  nameBn: string;
}

/**
 * Create (no `node`) or edit one node of the territory tree: names, display order and the level
 * above (a route's area and a market's route are required; a territory's zone and an area's
 * territory may stay empty). A new zone may also be its own territory (`alsoTerritory`). The
 * on/off switch has its own dialog (RowActions). Rules from jesan-api: names ≤ 120, unique on
 * their level (409 `<LEVEL>_NAME_DUPLICATE` under the name).
 */
export function LevelDialog({
  level,
  node,
  parentId,
  tree,
  onClose,
  onSaved,
  slug,
  businessId,
}: {
  level: TerritoryLevel;
  node: TreeNode | null;
  /** Preset parent on create ("add a route to this area"). */
  parentId?: string | null;
  /** The tree (every status) for the parent choices; undefined while it loads or without access. */
  tree: TerritoryTree | undefined;
  onClose: () => void;
  onSaved: (message: string, saved: SavedNode) => void;
  slug: string;
  businessId: string;
}) {
  const t = useTranslations('dealership');
  const locale = useLocale();
  const errorMessage = useErrorMessage();
  const id = useId();
  const saveArea = useSaveArea(slug, businessId);
  const saveLevel = useSaveLevel(
    slug,
    businessId,
    level === 'area' ? 'zone' : (level as TreeLevel),
  );
  const save = level === 'area' ? saveArea : saveLevel;
  const parent = PARENT[level];
  const currentParent = node ? parentIdOf(node, level) : (parentId ?? null);

  const [nameEn, setNameEn] = useState(node?.nameEn ?? '');
  const [nameBn, setNameBn] = useState(node?.nameBn ?? '');
  const [sortOrder, setSortOrder] = useState(node ? String(node.sortOrder) : '');
  const [parentValue, setParentValue] = useState(currentParent ?? '');
  const [alsoTerritory, setAlsoTerritory] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const inFlight = useRef(false);

  // Active parents, plus the one this node is in now even if it has been switched off since.
  const parentOptions =
    parent && tree
      ? nodesOf(tree, parent.level).filter((p) => p.isActive || p.id === currentParent)
      : [];
  const levelName = (l: TerritoryLevel) => t('territory.level', { level: l });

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
    if (parent && PARENT_REQUIRED[level] && !parentValue)
      found[parent.field] = t('common.required');
    setErrors(found);
    setServerError(null);
    if (Object.keys(found).length) return;

    const body: LevelPatch & { territoryId?: string | null } = {};
    if (!node || en !== node.nameEn) body.nameEn = en;
    if (!node || bn !== node.nameBn) body.nameBn = bn;
    if (order && (!node || Number(order) !== node.sortOrder)) body.sortOrder = Number(order);
    if (parent && (parentValue || null) !== (node ? currentParent : null)) {
      // An optional parent cleared on edit is sent as null; a create leaves it out.
      (body as Record<string, string | null>)[parent.field] = parentValue || null;
    }
    if (level === 'zone' && !node && alsoTerritory) body.alsoTerritory = true;
    if (node && Object.keys(body).length === 0) {
      setServerError(t('common.nothingToChange'));
      return;
    }

    inFlight.current = true;
    try {
      const saved: SavedNode =
        level === 'area'
          ? await saveArea.mutateAsync({ id: node?.id, body: body as AreaPatch })
          : await saveLevel.mutateAsync({ id: node?.id, body });
      onSaved(node ? t('common.saved') : t('common.created'), saved);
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
      title={
        node ? t('territory.editTitle', { name: node.nameEn }) : t('territory.newTitle', { level })
      }
    >
      <form noValidate onSubmit={onSubmit} className="space-y-2.5">
        <FormError message={serverError} />
        {parent ? (
          <Field
            id={`${id}-parent`}
            label={levelName(parent.level)}
            error={errors[parent.field]}
            hint={PARENT_REQUIRED[level] ? undefined : t('territory.parentOptional')}
          >
            <select
              id={`${id}-parent`}
              value={parentValue}
              onChange={(e) => setParentValue(e.target.value)}
              aria-invalid={Boolean(errors[parent.field]) || undefined}
              aria-describedby={
                errors[parent.field]
                  ? `${id}-parent-error`
                  : PARENT_REQUIRED[level]
                    ? undefined
                    : `${id}-parent-hint`
              }
              required={PARENT_REQUIRED[level]}
              className={inputClass}
            >
              <option value="">
                {PARENT_REQUIRED[level] ? t('territory.choose') : t('territory.noParent')}
              </option>
              {parentOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {localizedName(p, locale)}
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
        {level === 'zone' && !node ? (
          <div className="flex items-start gap-2">
            <input
              id={`${id}-also`}
              type="checkbox"
              checked={alsoTerritory}
              onChange={(e) => setAlsoTerritory(e.target.checked)}
              aria-describedby={`${id}-also-hint`}
              className="mt-1 size-5 accent-primary"
            />
            <div>
              <label htmlFor={`${id}-also`} className="text-sm font-medium">
                {t('territory.alsoTerritory')}
              </label>
              <p id={`${id}-also-hint`} className="text-sm text-fg-muted">
                {t('territory.alsoTerritoryHint')}
              </p>
            </div>
          </div>
        ) : null}
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={save.isPending} aria-busy={save.isPending}>
            {save.isPending ? t('common.saving') : node ? t('common.save') : t('common.create')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
