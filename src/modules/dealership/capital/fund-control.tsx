'use client';

import { ShieldCheck, ShieldOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { useErrorMessage } from '@/core/api/field-errors';
import { useCan } from '@/core/auth/can';
import { Button } from '@/core/ui/button';
import { ConfirmDialog } from '@/core/ui/confirm-dialog';
import { Figure, PendingFigure } from '../master-data/shared/display';
import { Notice } from '../master-data/shared/states';
import { useUpdateFundControl } from './api';
import type { FundControl } from './types';

/**
 * The fund-control switch. `block` makes jesan-api refuse any payment, expense, withdrawal or
 * transfer larger than what the business holds; `off` (the default) checks nothing. Switching it
 * is the owner's call (`capital.manage`) and always asks first, with what the business holds now
 * on screen, because turning it on is only wise after the capital has been entered.
 */
export function FundControlCard({
  slug,
  businessId,
  fundControl,
  fundBalance,
  ready,
}: {
  slug: string;
  businessId: string;
  /** Missing only until the page knows them; the card keeps its place meanwhile. */
  fundControl: FundControl | undefined;
  fundBalance: string | undefined;
  /** Whether the position is here: the switch waits for it, so its result has a place to land. */
  ready: boolean;
}) {
  const t = useTranslations('dealership.capital.control');
  const tc = useTranslations('dealership.common');
  const errorMessage = useErrorMessage();
  const canManage = useCan('capital.manage');
  const update = useUpdateFundControl(slug, businessId);
  const [target, setTarget] = useState<FundControl | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const on = fundControl === 'block';
  const next: FundControl = on ? 'off' : 'block';

  const confirm = async () => {
    if (inFlight.current || !target) return;
    inFlight.current = true;
    setError(null);
    try {
      await update.mutateAsync(target);
      setNotice(t(target === 'block' ? 'turnedOn' : 'turnedOff'));
      setTarget(null);
    } catch (cause) {
      setError(errorMessage.message(cause));
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <section
      aria-labelledby="fund-control-title"
      className="dash-scope space-y-1.5 rounded-card border border-[var(--dash-blue-card-border)] bg-[var(--dash-blue-card-bg)] p-2 text-[var(--dash-fg)] shadow-[var(--dash-shadow)] sm:p-2.5"
    >
      {/* Beside the text from a tablet up: wrapping would depend on the font that is loaded yet. */}
      <div className="flex flex-wrap items-start justify-between gap-1.5 sm:flex-nowrap">
        <div className="flex min-w-0 items-start gap-1.5">
          <span
            aria-hidden
            className="dash-disc inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-[var(--dash-blue-icon-bg)] text-[var(--dash-blue-accent)]"
          >
            {on ? <ShieldCheck className="size-6" /> : <ShieldOff className="size-6" />}
          </span>
          <div className="min-w-0">
            <h2 id="fund-control-title" className="text-base font-semibold">
              {t('title')}
            </h2>
            <p className="text-sm font-medium">
              {fundControl ? t(`state.${fundControl}`) : <PendingFigure className="w-10" />}
              <span className="font-normal text-[var(--dash-fg-muted)]">
                {' · '}
                {t('holds')}{' '}
                <Figure value={fundBalance} className="text-base font-bold text-[var(--dash-fg)]" />
              </span>
            </p>
            <p className="mt-1 max-w-prose text-sm text-[var(--dash-fg-muted)]">
              {fundControl ? (
                t(`description.${fundControl}`)
              ) : (
                <span
                  aria-hidden
                  className="animate-pulse rounded bg-border box-decoration-clone text-transparent select-none motion-reduce:animate-none"
                >
                  {t('description.off')}
                </span>
              )}
            </p>
          </div>
        </div>
        {canManage ? (
          <Button
            variant="secondary"
            className="shrink-0"
            disabled={!ready || !fundControl}
            onClick={() => {
              setError(null);
              setNotice(null);
              setTarget(next);
            }}
          >
            {t(on ? 'turnOff' : 'turnOn')}
          </Button>
        ) : null}
      </div>
      <Notice>{notice}</Notice>

      {target ? (
        <ConfirmDialog
          open
          title={t(`confirm.${target}.title`)}
          confirmLabel={t(`confirm.${target}.confirm`)}
          cancelLabel={tc('cancel')}
          pending={update.isPending}
          pendingLabel={tc('saving')}
          error={error}
          onCancel={() => (update.isPending ? undefined : setTarget(null))}
          onConfirm={() => void confirm()}
        >
          <div className="space-y-2">
            <p>{t(`confirm.${target}.body`)}</p>
            <p className="text-sm text-fg-muted">
              {t('holds')} <Figure value={fundBalance} />
            </p>
          </div>
        </ConfirmDialog>
      ) : null}
    </section>
  );
}
