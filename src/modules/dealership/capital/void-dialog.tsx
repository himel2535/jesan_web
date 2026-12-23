'use client';

import { useTranslations } from 'next-intl';
import { useId, useRef, useState, type ReactNode } from 'react';
import { useErrorMessage } from '@/core/api/field-errors';
import { ConfirmDialog } from '@/core/ui/confirm-dialog';
import { ReasonInput, reasonError } from '../master-data/shared/fields';

/**
 * Void a capital entry or a transfer: a reason of 3–500 characters, then the owner's confirm.
 * Nothing is deleted; jesan-api cancels the record and its ledger line(s) in one transaction, and
 * may refuse (`FUND_INSUFFICIENT`, `FUND_TRANSFER_HAS_REPAYMENTS`), which is shown in the dialog
 * by its stable code. The reason is kept when it fails, so the owner can try again.
 */
export function VoidDialog({
  title,
  confirmLabel,
  doneMessage,
  children,
  run,
  pending,
  onClose,
  onDone,
}: {
  title: string;
  confirmLabel: string;
  doneMessage: string;
  /** What voiding does, in words (shown above the reason). */
  children: ReactNode;
  run: (reason: string) => Promise<unknown>;
  pending: boolean;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const tc = useTranslations('dealership.common');
  const id = useId();
  const errorMessage = useErrorMessage();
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
      await run(reason.trim());
      onDone(doneMessage);
    } catch (cause) {
      setError(errorMessage.message(cause));
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <ConfirmDialog
      open
      title={title}
      confirmLabel={confirmLabel}
      cancelLabel={tc('cancel')}
      danger
      pending={pending}
      pendingLabel={tc('saving')}
      error={error}
      onCancel={() => (pending ? undefined : onClose())}
      onConfirm={() => void confirm()}
    >
      <div className="space-y-2">
        <div>{children}</div>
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
