'use client';

import { Download, TriangleAlert } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState, type FormEvent } from 'react';
import { useErrorMessage } from '@/core/api/field-errors';
import { useSession } from '@/core/auth/session-context';
import { Button } from '@/core/ui/button';
import { Card } from '@/core/ui/card';
import { Modal } from '@/core/ui/modal';
import { PasswordInput } from '@/core/ui/password-input';
import { Field, describedBy, inputClass } from '@/core/ui/text-field';
import { useToast } from '@/core/ui/toast';
import { useResetDatabase } from './api';
import { BackupDialog } from './backup';

/** Must match the API (docs/API.md §14-ঘ). */
export const RESET_CONFIRM_TEXT = 'RESET';

/**
 * Settings → Danger Zone: empties business data while testing. Only the platform owner sees it
 * (a UI convenience); the API also needs ALLOW_DB_RESET=true and refuses everyone else.
 */
export function DangerZone() {
  const t = useTranslations('settings.dangerZone');
  const { user } = useSession();
  const [open, setOpen] = useState<'reset' | 'backup' | null>(null);
  if (!user.isPlatformOwner) return null;

  return (
    <>
      <Card className="mt-4 border border-danger" aria-labelledby="danger-zone-title" role="region">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <h2
              id="danger-zone-title"
              className="flex items-center gap-2 text-lg font-semibold text-danger"
            >
              <TriangleAlert aria-hidden className="size-5" />
              {t('title')}
            </h2>
            <p className="max-w-prose text-sm text-fg-muted">{t('description')}</p>
          </div>
          <Button variant="danger" onClick={() => setOpen('reset')}>
            {t('open')}
          </Button>
        </div>
      </Card>
      {open === 'reset' ? (
        <ResetDatabaseDialog onClose={() => setOpen(null)} onBackup={() => setOpen('backup')} />
      ) : null}
      {open === 'backup' ? <BackupDialog onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function ResetDatabaseDialog({ onClose, onBackup }: { onClose: () => void; onBackup: () => void }) {
  const t = useTranslations('settings.dangerZone');
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const mutation = useResetDatabase();
  const errorMessage = useErrorMessage();
  // Never in the URL, a cache or storage: component state only, cleared after sending.
  const [password, setPassword] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [errors, setErrors] = useState<{ password?: string; confirmText?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const ready = password.length > 0 && confirmText === RESET_CONFIRM_TEXT;

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current || !ready) return;
    inFlight.current = true;
    setErrors({});
    setServerError(null);
    try {
      const result = await mutation.mutateAsync({ password, confirmText });
      setPassword('');
      setConfirmText('');
      toast.success(t('success', { count: result.truncatedCount }));
      router.refresh();
      onClose();
    } catch (cause) {
      setPassword('');
      const split = errorMessage.split(cause, ['password', 'confirmText'] as const);
      setErrors(split.fields);
      setServerError(split.form);
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <Modal
      open
      onClose={() => (mutation.isPending ? undefined : onClose())}
      title={t('dialogTitle')}
    >
      <form noValidate onSubmit={onSubmit} className="space-y-2.5">
        <p className="text-sm text-fg-muted">{t('dialogIntro')}</p>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2">
          <p className="text-sm">{t('backupFirst')}</p>
          <Button variant="secondary" onClick={onBackup} disabled={mutation.isPending}>
            <Download aria-hidden className="size-4" />
            {t('backupButton')}
          </Button>
        </div>
        <div role="alert">
          {serverError ? (
            <p className="rounded-lg border border-danger px-3 py-2 text-sm font-medium text-danger">
              {serverError}
            </p>
          ) : null}
        </div>
        <Field id={`${id}-pw`} label={t('password')} error={errors.password}>
          <PasswordInput
            id={`${id}-pw`}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={Boolean(errors.password) || undefined}
            aria-describedby={describedBy(`${id}-pw`, { error: Boolean(errors.password) })}
          />
        </Field>
        <Field
          id={`${id}-confirm`}
          label={t('confirmLabel', { text: RESET_CONFIRM_TEXT })}
          error={errors.confirmText}
        >
          <input
            id={`${id}-confirm`}
            className={inputClass}
            autoComplete="off"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            aria-invalid={Boolean(errors.confirmText) || undefined}
            aria-describedby={describedBy(`${id}-confirm`, { error: Boolean(errors.confirmText) })}
          />
        </Field>
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            {t('cancel')}
          </Button>
          <Button
            type="submit"
            variant="danger"
            disabled={!ready || mutation.isPending}
            aria-busy={mutation.isPending}
          >
            {mutation.isPending ? t('resetting') : t('submit')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
