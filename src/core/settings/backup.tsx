'use client';

import { Download } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useRef, useState, type FormEvent } from 'react';
import { useErrorMessage } from '@/core/api/field-errors';
import { useSession } from '@/core/auth/session-context';
import { useFormat } from '@/core/i18n/use-format';
import { Button } from '@/core/ui/button';
import { Card } from '@/core/ui/card';
import { Modal } from '@/core/ui/modal';
import { PasswordInput } from '@/core/ui/password-input';
import { Field, describedBy } from '@/core/ui/text-field';
import { useToast } from '@/core/ui/toast';
import { settingsPath } from './access';
import { useBackupStatus, useDownloadBackup, type BackupComputer, type BackupStatus } from './api';
import { ComputerBackupDialog } from './computer-backup';

/** From this many days on, the owner is reminded to take a new backup. */
export const REMIND_AFTER_DAYS = 7;

/** A computer saves one every day: from this many days on, something stopped it. */
export const COMPUTER_LATE_AFTER_DAYS = 2;

const isLate = (computer: BackupComputer) => computer.daysAgo >= COMPUTER_LATE_AFTER_DAYS;

/** A backup by hand is only asked for while no computer saves one by itself. */
const isDue = ({ daysAgo, computers }: BackupStatus) =>
  computers.length === 0 && (daysAgo === null || daysAgo >= REMIND_AFTER_DAYS);

/** Every computer stopped. While one still saves, only its card in Settings shows the other. */
const hasStopped = ({ computers }: BackupStatus) => computers.length > 0 && computers.every(isLate);

function useBackupTexts() {
  const t = useTranslations('settings.backup');
  const format = useFormat();
  const when = (moment: string, daysAgo: number) => ({
    date: format.date(moment),
    ago:
      daysAgo <= 0
        ? t('today')
        : daysAgo === 1
          ? t('yesterday')
          : t('daysAgo', { days: format.number(daysAgo) }),
  });
  return {
    /** "Last backup: 24 Dec 2026 (7 days ago)", or that there never was one, not even on a computer. */
    last: ({ lastBackupAt, daysAgo, computers }: BackupStatus) =>
      lastBackupAt === null || daysAgo === null
        ? computers.length > 0
          ? null
          : t('never')
        : t('last', when(lastBackupAt, daysAgo)),
    computer: ({ name, lastBackupAt, daysAgo }: BackupComputer) =>
      t('computerLast', { name, ...when(lastBackupAt, daysAgo) }),
  };
}

/**
 * Settings → full backup: every business's books in a PDF and an Excel file, to go on by hand if
 * the software or the internet is ever gone. Only the platform owner sees it; the API refuses
 * everyone else.
 */
export function BackupCard() {
  const t = useTranslations('settings.backup');
  const { user } = useSession();
  const status = useBackupStatus({ enabled: user.isPlatformOwner });
  const texts = useBackupTexts();
  const [open, setOpen] = useState<'download' | 'computer' | null>(null);
  if (!user.isPlatformOwner) return null;

  return (
    <>
      <Card className="mt-4" aria-labelledby="backup-title" role="region">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <h2 id="backup-title" className="flex items-center gap-2 text-lg font-semibold">
              <Download aria-hidden className="size-5" />
              {t('title')}
            </h2>
            <p className="max-w-prose text-sm text-fg-muted">{t('description')}</p>
            {/* Always one line high, so nothing moves when the answer comes. */}
            <p
              className={`min-h-5 text-sm ${status.data && isDue(status.data) ? 'font-semibold text-danger' : 'text-fg-muted'}`}
            >
              {status.data ? texts.last(status.data) : null}
            </p>
          </div>
          <Button onClick={() => setOpen('download')}>{t('open')}</Button>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
          <div className="space-y-1">
            <h3 className="font-semibold">{t('computerTitle')}</h3>
            <p className="max-w-prose text-sm text-fg-muted">{t('computerDescription')}</p>
            <ul className="min-h-5 text-sm">
              {status.data?.computers.map((computer) => (
                <li
                  key={`${computer.name} ${computer.lastBackupAt}`}
                  className={isLate(computer) ? 'font-semibold text-danger' : 'text-fg-muted'}
                >
                  {texts.computer(computer)}
                  {isLate(computer) ? ` ${t('computerLate')}` : null}
                </li>
              ))}
              {status.data?.computers.length === 0 ? (
                <li className="text-fg-muted">{t('computerNone')}</li>
              ) : null}
            </ul>
          </div>
          <Button variant="secondary" onClick={() => setOpen('computer')}>
            {t('computerOpen')}
          </Button>
        </div>
      </Card>
      {open === 'download' ? <BackupDialog onClose={() => setOpen(null)} /> : null}
      {open === 'computer' ? <ComputerBackupDialog onClose={() => setOpen(null)} /> : null}
    </>
  );
}

/**
 * On the page of all businesses, only when a new backup is due or the computers stopped saving
 * theirs. Below the cards: it moves none.
 */
export function BackupReminder({ businessSlug }: { businessSlug: string }) {
  const t = useTranslations('settings.backup');
  const { user } = useSession();
  const status = useBackupStatus({ enabled: user.isPlatformOwner });
  const texts = useBackupTexts();
  if (!status.data) return null;
  const stopped = hasStopped(status.data);
  if (!stopped && !isDue(status.data)) return null;
  const newest = status.data.computers[0];

  return (
    <Card
      className="mt-3 flex flex-wrap items-center justify-between gap-2"
      aria-labelledby="backup-reminder-title"
      role="region"
    >
      <div>
        <h2 id="backup-reminder-title" className="font-semibold">
          {t(stopped ? 'stoppedTitle' : 'reminderTitle')}
        </h2>
        <p className={`text-sm ${stopped ? 'font-semibold text-danger' : 'text-fg-muted'}`}>
          {stopped && newest ? texts.computer(newest) : texts.last(status.data)}
        </p>
      </div>
      <Link
        href={settingsPath(businessSlug, 'users')}
        prefetch={false}
        className="inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-semibold text-fg underline underline-offset-4"
      >
        {t(stopped ? 'stoppedLink' : 'reminderLink')}
      </Link>
    </Card>
  );
}

export function BackupDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations('settings.backup');
  const id = useId();
  const language = useLocale();
  const toast = useToast();
  const mutation = useDownloadBackup();
  const errorMessage = useErrorMessage();
  // Never in the URL, a cache or storage: component state only, cleared after sending.
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string>();
  const [serverError, setServerError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current || !password) return;
    inFlight.current = true;
    setPasswordError(undefined);
    setServerError(null);
    try {
      await mutation.mutateAsync({ password, language });
      toast.success(t('success'));
      onClose();
    } catch (cause) {
      const split = errorMessage.split(cause, ['password'] as const);
      setPasswordError(split.fields.password);
      setServerError(split.form);
    } finally {
      setPassword('');
      mutation.reset();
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
        <ul className="list-disc space-y-1 pl-5 text-sm text-fg-muted">
          <li>{t('pointPdf')}</li>
          <li>{t('pointExcel')}</li>
          <li>{t('pointRestore')}</li>
          <li>{t('pointKeepSafe')}</li>
        </ul>
        <div role="alert">
          {serverError ? (
            <p className="rounded-lg border border-danger px-3 py-2 text-sm font-medium text-danger">
              {serverError}
            </p>
          ) : null}
        </div>
        <Field id={`${id}-pw`} label={t('password')} error={passwordError}>
          <PasswordInput
            id={`${id}-pw`}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={Boolean(passwordError) || undefined}
            aria-describedby={describedBy(`${id}-pw`, { error: Boolean(passwordError) })}
          />
        </Field>
        <p role="status" className="min-h-5 text-sm">
          {mutation.isPending ? t('wait') : null}
        </p>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            {t('cancel')}
          </Button>
          <Button
            type="submit"
            disabled={!password || mutation.isPending}
            aria-busy={mutation.isPending}
          >
            {mutation.isPending ? t('preparing') : t('submit')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
