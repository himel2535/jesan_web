'use client';

import { Ban } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useMemo, useRef, useState } from 'react';
import { type RequestTarget, useRequestChange } from '@/core/approvals/request-dialog';
import { useErrorMessage } from '@/core/api/field-errors';
import { useCan } from '@/core/auth/can';
import { NO_ACTIONS, presentItems, type RecordActions } from '@/core/ui/detail-page';
import { ConfirmDialog } from '@/core/ui/confirm-dialog';
import { ReasonInput, reasonError } from '../../master-data/shared/fields';
import { useVoidSalesReturn } from '../api';
import { useSalesErrorMessage } from '../shared';
import type { SalesReturn } from '../types';

export function useSalesReturnActions({
  slug,
  businessId,
  salesReturn,
  onDone,
}: {
  slug: string;
  businessId: string;
  salesReturn: SalesReturn;
  onDone: (message: string) => void;
}): RecordActions {
  const t = useTranslations('dealership.sales.salesReturns');
  const canVoid = useCan('sales.return.void');
  const canRequest = useCan('change.request');
  const [dialog, setDialog] = useState<'void' | null>(null);

  const requestTarget = useMemo((): RequestTarget | null => {
    if (!canRequest || salesReturn.status === 'void') return null;
    if (canVoid) return null;
    return {
      entityType: 'sales_return',
      entityId: salesReturn.id,
      name: salesReturn.code,
      fields: [],
      voidable: true,
    };
  }, [canRequest, canVoid, salesReturn]);

  const request = useRequestChange(slug, requestTarget, onDone);
  if (salesReturn.status === 'void') return NO_ACTIONS;

  return {
    correctItem: null,
    otherItems: presentItems([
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
          <VoidSalesReturnDialog
            slug={slug}
            businessId={businessId}
            salesReturn={salesReturn}
            onClose={() => setDialog(null)}
            onDone={(m) => (setDialog(null), onDone(m))}
          />
        ) : null}
      </>
    ),
  };
}

function VoidSalesReturnDialog({
  slug,
  businessId,
  salesReturn,
  onClose,
  onDone,
}: {
  slug: string;
  businessId: string;
  salesReturn: SalesReturn;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const t = useTranslations('dealership.sales.salesReturns.void');
  const tc = useTranslations('dealership.common');
  const id = useId();
  const errorMessage = useErrorMessage();
  const salesError = useSalesErrorMessage();
  const voidReturn = useVoidSalesReturn(slug, businessId);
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
      await voidReturn.mutateAsync({ id: salesReturn.id, reason: reason.trim() });
      onDone(t('done'));
    } catch (cause) {
      setError(salesError(cause) ?? errorMessage.message(cause));
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <ConfirmDialog
      open
      title={t('title', { code: salesReturn.code })}
      confirmLabel={t('confirm')}
      cancelLabel={tc('cancel')}
      danger
      pending={voidReturn.isPending}
      pendingLabel={tc('saving')}
      error={error}
      onCancel={() => (voidReturn.isPending ? undefined : onClose())}
      onConfirm={() => void confirm()}
    >
      <div className="space-y-2">
        <p>{t('body')}</p>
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
