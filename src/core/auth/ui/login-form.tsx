'use client';

import { LockKeyhole, LogIn, Mail } from 'lucide-react';
import { navigateTo } from '@/core/lib/navigation';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { apiFetch } from '@/core/api/client';
import { ApiError } from '@/core/api/errors';
import { Button } from '@/core/ui/button';
import { cn } from '@/core/ui/cn';
import { PasswordInput } from '@/core/ui/password-input';
import { Field, describedBy, inputClass } from '@/core/ui/text-field';
import { safeNextPath } from '../next-path';

type FormError =
  | { kind: 'invalid' }
  | { kind: 'tooMany'; seconds?: number }
  | { kind: 'unavailable' }
  | { kind: 'unknown' };

/** Maps a login failure to the one message the user should see (docs/API.md §7 and §9). */
export function loginErrorFor(error: unknown): FormError {
  if (!(error instanceof ApiError)) return { kind: 'unknown' };
  // Wrong password, unknown user, inactive and locked all return the same 401 on purpose.
  if (error.status === 401) return { kind: 'invalid' };
  if (error.status === 429) return { kind: 'tooMany', seconds: error.retryAfterSeconds };
  if (error.isServerUnavailable) return { kind: 'unavailable' };
  return { kind: 'unknown' };
}

/** A decorative icon inside the start of the field; the input makes room for it (`fieldClass`). */
function WithIcon({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="relative">
      {children}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-0 flex w-12 items-center justify-center text-fg"
      >
        {icon}
      </span>
    </div>
  );
}

const fieldClass = 'min-h-13 rounded-xl pl-12';

export function LoginForm({ next }: { next: string }) {
  const t = useTranslations('auth');
  const tc = useTranslations('common');
  const id = useId();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [missing, setMissing] = useState<{ identifier?: boolean; password?: boolean }>({});
  const [error, setError] = useState<FormError | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // A ref, not state: two quick clicks happen before React re-renders the disabled button.
  const inFlight = useRef(false);
  const identifierRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;

    const nowMissing = { identifier: !identifier.trim(), password: !password };
    setMissing(nowMissing);
    if (nowMissing.identifier || nowMissing.password) {
      (nowMissing.identifier ? identifierRef : passwordRef).current?.focus();
      return;
    }

    inFlight.current = true;
    setSubmitting(true);
    setError(null);
    try {
      await apiFetch('/auth/login', {
        method: 'POST',
        body: { identifier: identifier.trim(), password },
        skipAuthRefresh: true,
      });
      // Full navigation: the server reads the new cookies and renders the protected page.
      navigateTo(safeNextPath(next));
      return;
    } catch (cause) {
      const failure = loginErrorFor(cause);
      setError(failure);
      // A sleeping backend says nothing about the password, so keep it: "Try again" resubmits it.
      // Any other failure clears it, as before (CLAUDE.md: never keep a password around).
      if (failure.kind !== 'unavailable') setPassword('');
      inFlight.current = false;
      setSubmitting(false);
      passwordRef.current?.focus();
    }
  };

  const message =
    error === null
      ? null
      : error.kind === 'tooMany'
        ? error.seconds
          ? t('tooManyWithSeconds', { seconds: error.seconds })
          : t('tooMany')
        : error.kind === 'unavailable'
          ? tc('serverWaking')
          : t(error.kind);

  const identifierId = `${id}-identifier`;
  const passwordId = `${id}-password`;
  const errorId = `${id}-form-error`;
  const credentialsInvalid = error?.kind === 'invalid';

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      aria-describedby={message ? errorId : undefined}
      className="space-y-5"
    >
      <div id={errorId} role="alert" aria-live="assertive">
        {message ? (
          <div className="space-y-2 rounded-lg border border-danger px-3 py-2">
            <p className="text-sm font-medium text-danger">{message}</p>
            {error?.kind === 'unavailable' ? (
              <Button type="submit" variant="secondary" disabled={submitting}>
                {tc('retry')}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      <Field
        id={identifierId}
        label={t('identifier')}
        error={missing.identifier ? t('required') : undefined}
      >
        <WithIcon icon={<Mail className="size-5" />}>
          <input
            ref={identifierRef}
            id={identifierId}
            name="identifier"
            type="text"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            aria-invalid={missing.identifier || credentialsInvalid || undefined}
            aria-describedby={describedBy(identifierId, { error: missing.identifier })}
            placeholder={t('identifierPlaceholder')}
            className={cn(inputClass, fieldClass)}
          />
        </WithIcon>
      </Field>

      <Field
        id={passwordId}
        label={t('password')}
        error={missing.password ? t('required') : undefined}
      >
        <WithIcon icon={<LockKeyhole className="size-5" />}>
          <PasswordInput
            ref={passwordRef}
            id={passwordId}
            name="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={missing.password || credentialsInvalid || undefined}
            aria-describedby={describedBy(passwordId, { error: missing.password })}
            placeholder={t('passwordPlaceholder')}
            className={fieldClass}
          />
        </WithIcon>
      </Field>

      <Button
        type="submit"
        size="lg"
        disabled={submitting}
        aria-busy={submitting}
        className="min-h-14 w-full rounded-xl"
      >
        <LogIn aria-hidden className="size-5" />
        {submitting ? t('submitting') : t('submit')}
      </Button>
    </form>
  );
}
