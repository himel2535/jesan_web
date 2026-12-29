'use client';

import { useTranslations } from 'next-intl';
import { useId, useRef, useState, type FormEvent } from 'react';
import { useErrorMessage } from '@/core/api/field-errors';
import { Button } from '@/core/ui/button';
import { ConfirmDialog } from '@/core/ui/confirm-dialog';
import { Modal } from '@/core/ui/modal';
import { Field, inputClass } from '@/core/ui/text-field';
import { useAssignSr, useEndSrAssignment, useSalesmen } from '../api';
import { useNameOf } from '../shared/display';
import { TextInput } from '../shared/fields';
import { FormError } from '../shared/states';
import type { TreeArea, TreeTerritory } from '../types';

export type SrTarget =
  { level: 'territory'; node: TreeTerritory } | { level: 'area'; node: TreeArea };

const FIELDS = ['userId'] as const;

/**
 * Put a salesman in charge of one territory or one area (`sr.assign`). One salesman at a time:
 * when someone is in charge now, saving hands over (their charge ends today), and the dialog says
 * so before saving. The list holds the business's active salesmen (`GET sr-assignments/salesmen`).
 */
export function AssignSrDialog({
  target,
  onClose,
  onSaved,
  slug,
  businessId,
}: {
  target: SrTarget;
  onClose: () => void;
  onSaved: (message: string) => void;
  slug: string;
  businessId: string;
}) {
  const t = useTranslations('dealership');
  const id = useId();
  const nameOf = useNameOf();
  const errorMessage = useErrorMessage();
  const salesmen = useSalesmen(slug, businessId);
  const assign = useAssignSr(slug, businessId);
  const current = target.node.sr ?? null;
  const [userId, setUserId] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [serverError, setServerError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const name = nameOf(target.node);
  const choices = (salesmen.data ?? []).filter((s) => s.id !== current?.id);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (inFlight.current) return;
    setServerError(null);
    if (!userId) {
      setError(t('common.required'));
      return;
    }
    setError(undefined);
    inFlight.current = true;
    try {
      await assign.mutateAsync({
        userId,
        ...(target.level === 'area' ? { areaId: target.node.id } : { territoryId: target.node.id }),
        ...(current ? { replace: true } : {}),
      });
      onSaved(t('sr.assigned'));
      onClose();
    } catch (caught) {
      const split = errorMessage.split(caught, FIELDS);
      setError(split.fields.userId);
      setServerError(split.form);
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <Modal
      open
      onClose={() => (assign.isPending ? undefined : onClose())}
      title={t('sr.assignTitle', { name })}
    >
      <form noValidate onSubmit={onSubmit} className="space-y-2.5">
        <FormError message={serverError} />
        {current && choices.length > 0 ? (
          <p className="rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm">
            {t('sr.handover', { name: current.name })}
          </p>
        ) : null}
        {salesmen.isSuccess && choices.length === 0 ? (
          <p className="text-sm text-fg-muted">{t('sr.noSalesmen')}</p>
        ) : (
          <Field id={`${id}-user`} label={t('sr.salesman')} error={error}>
            <select
              id={`${id}-user`}
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              aria-invalid={Boolean(error) || undefined}
              aria-describedby={error ? `${id}-user-error` : undefined}
              aria-busy={salesmen.isPending || undefined}
              required
              className={inputClass}
            >
              <option value="">{t('territory.choose')}</option>
              {choices.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={assign.isPending}>
            {t('common.cancel')}
          </Button>
          <Button
            type="submit"
            disabled={assign.isPending || choices.length === 0}
            aria-busy={assign.isPending}
          >
            {assign.isPending ? t('common.saving') : t('common.save')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** End a salesman's charge of a territory or an area today; the reason is optional. */
export function EndSrDialog({
  target,
  onClose,
  onSaved,
  slug,
  businessId,
}: {
  target: SrTarget;
  onClose: () => void;
  onSaved: (message: string) => void;
  slug: string;
  businessId: string;
}) {
  const t = useTranslations('dealership');
  const id = useId();
  const nameOf = useNameOf();
  const errorMessage = useErrorMessage();
  const end = useEndSrAssignment(slug, businessId);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const sr = target.node.sr;
  if (!sr) return null;

  const onConfirm = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setError(null);
    try {
      await end.mutateAsync({ id: sr.assignmentId, reason: reason.trim() });
      onSaved(t('sr.ended'));
      onClose();
    } catch (caught) {
      setError(errorMessage.message(caught));
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <ConfirmDialog
      open
      title={t('sr.endTitle', { name: sr.name })}
      confirmLabel={t('sr.end')}
      cancelLabel={t('common.cancel')}
      onConfirm={() => void onConfirm()}
      onCancel={onClose}
      pending={end.isPending}
      pendingLabel={t('common.saving')}
      error={error}
      danger
    >
      <div className="space-y-2">
        <p>{t('sr.endBody', { name: sr.name, place: nameOf(target.node) })}</p>
        <TextInput
          id={`${id}-reason`}
          label={t('sr.endReason')}
          hint={t('sr.endReasonHint')}
          value={reason}
          onChange={setReason}
          maxLength={500}
        />
      </div>
    </ConfirmDialog>
  );
}
