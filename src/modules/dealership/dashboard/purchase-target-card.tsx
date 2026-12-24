'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowRight, Check, Pencil, Target, Trash2, X } from 'lucide-react';
import { useCan } from '@/core/auth/can';
import { useFormat } from '@/core/i18n/use-format';
import { cn } from '@/core/ui/cn';
import { useDefaultUnit } from '../commission/shared';
import { monthPeriods } from './periods';
import { useDashboardKpis, useDashboardSettings, useUpdateDashboardSettings } from './api';

const MIN_TARGET = 1;
const MAX_TARGET = 9_999_999;

/**
 * The owner sets a monthly purchase target in bags; everyone who sees the
 * dashboard sees the progress. Current purchase quantity comes from this
 * month's KPIs (purchaseQuantity), truncated to whole bags because the
 * target itself is whole-bag.
 *
 * Target lives on the server (`businesses.config.dashboard`) through
 * `GET/PUT /dashboard/settings`, so one owner's device matches the next
 * one. Only owners (`dashboard.settings.manage`) see the edit controls;
 * other staff see read-only progress.
 */
export function PurchaseTargetCard({
  slug,
  businessId,
  today,
}: {
  slug: string;
  businessId: string;
  today: string;
}) {
  const t = useTranslations('dealership.dashboard');
  const format = useFormat();
  const unit = useDefaultUnit(slug, businessId);
  const canEdit = useCan('dashboard.settings.manage');

  const settings = useDashboardSettings(slug, businessId);
  const update = useUpdateDashboardSettings(slug, businessId);

  const month = monthPeriods(today, 'thisMonth').current;
  const kpis = useDashboardKpis(slug, businessId, month);
  const canSeePurchase = useCan('purchase.view');

  const target = settings.data?.monthlyPurchaseTargetBags ?? null;
  const currentFloat = canSeePurchase ? Number(kpis.data?.current.purchaseQuantity ?? '0') : 0;
  const currentBags = Number.isFinite(currentFloat) ? Math.floor(currentFloat) : 0;
  const unitName = unit.name;
  const [editing, setEditing] = useState(false);

  return (
    <div className="dash-target flex min-w-0 flex-col gap-1 rounded-lg border border-[var(--dash-border)] bg-[var(--dash-target-bg)] p-1">
      <div className="flex min-w-0 items-center gap-2">
        <span
          aria-hidden
          className="dash-badge inline-flex size-6 shrink-0 items-center justify-center rounded-lg bg-[var(--dash-purple-badge-bg)] text-[var(--dash-purple-badge-fg)]"
        >
          <Target className="size-3.5" />
        </span>
        <p className="min-w-0 truncate text-xs font-bold text-[var(--dash-fg)]">
          {t('target.title')}
        </p>
        {canEdit && target !== null && !editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="-my-0.5 ml-auto inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-[var(--dash-purple-accent)] hover:bg-[var(--dash-purple-icon-bg)]"
            aria-label={t('target.edit')}
            title={t('target.edit')}
          >
            <Pencil aria-hidden className="size-3.5" />
          </button>
        )}
      </div>

      {target === null ? (
        <UnsetState
          canEdit={canEdit}
          unitName={unitName}
          onSave={saveTarget}
          saving={update.isPending}
        />
      ) : (
        <SetState
          target={target}
          currentBags={currentBags}
          unitName={unitName}
          format={format}
          editing={editing}
          saving={update.isPending}
          onSave={(value) => {
            saveTarget(value);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
          onClear={() => {
            clearTarget();
            setEditing(false);
          }}
        />
      )}
      {update.isError && (
        <p role="alert" className="truncate text-[11px] font-medium text-[var(--dash-danger)]">
          {t('target.saveError')}
        </p>
      )}
    </div>
  );

  function saveTarget(value: number) {
    update.mutate({ monthlyPurchaseTargetBags: value });
  }
  function clearTarget() {
    update.mutate({ monthlyPurchaseTargetBags: null });
  }
}

/** When no target is set yet: owner sees an input, everyone else sees a short line. */
function UnsetState({
  canEdit,
  unitName,
  saving,
  onSave,
}: {
  canEdit: boolean;
  unitName: string;
  saving: boolean;
  onSave: (value: number) => void;
}) {
  const t = useTranslations('dealership.dashboard');
  const [editing, setEditing] = useState(false);
  if (!canEdit) {
    return <p className="text-xs text-[var(--dash-fg-muted)]">{t('target.unset')}</p>;
  }
  if (!editing) {
    return (
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-xs text-[var(--dash-fg-muted)]">{t('target.unset')}</p>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="dash-action inline-flex h-8 min-w-0 items-center justify-center gap-1 self-start rounded-lg bg-[var(--dash-purple-btn-bg)] px-2 text-xs font-semibold text-[var(--dash-purple-btn-fg)] hover:opacity-90"
        >
          <Target aria-hidden className="size-3.5" /> {t('target.setLabel', { unit: unitName })}
          <ArrowRight aria-hidden className="dash-action-go hidden size-4" />
        </button>
      </div>
    );
  }
  return (
    <TargetEditor
      initial={null}
      unitName={unitName}
      saving={saving}
      onSave={(value) => {
        onSave(value);
        setEditing(false);
      }}
      onCancel={() => setEditing(false)}
    />
  );
}

/** With a target set: show progress; the edit control lives in the header above. */
function SetState({
  target,
  currentBags,
  unitName,
  format,
  editing,
  saving,
  onSave,
  onCancel,
  onClear,
}: {
  target: number;
  currentBags: number;
  unitName: string;
  format: ReturnType<typeof useFormat>;
  editing: boolean;
  saving: boolean;
  onSave: (value: number) => void;
  onCancel: () => void;
  onClear: () => void;
}) {
  const t = useTranslations('dealership.dashboard');
  const done = currentBags >= target;
  const percent = Math.min(100, Math.max(0, Math.round((currentBags / target) * 100)));
  const remainingBags = Math.max(0, target - currentBags);

  if (editing) {
    return (
      <TargetEditor
        initial={target}
        unitName={unitName}
        saving={saving}
        onSave={onSave}
        onCancel={onCancel}
        onClear={onClear}
      />
    );
  }

  const bagsText = (count: number) => `${format.quantity(String(count))} ${unitName}`;

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dl className="flex min-w-0 flex-col text-xs">
        <Row label={t('target.targetLabel')} value={bagsText(target)} />
        <Row label={t('target.currentLabel')} value={bagsText(currentBags)} />
        <Row label={t('target.remainingLabel')} value={bagsText(remainingBags)} />
      </dl>
      <div className="flex min-w-0 items-center gap-2">
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--dash-surface-muted,var(--dash-border))]"
        >
          <div
            className={cn(
              'h-full rounded-full transition-[width]',
              done ? 'bg-[var(--dash-success)]' : 'bg-[var(--dash-purple-accent)]',
            )}
            style={{ width: `${percent}%` }}
          />
        </div>
        <p
          className={cn(
            'shrink-0 text-[11px] leading-4 font-semibold',
            done ? 'text-[var(--dash-success)]' : 'text-[var(--dash-fg-muted)]',
          )}
        >
          {done ? t('target.achieved') : t('target.progress', { percent })}
        </p>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-baseline justify-between gap-2">
      <dt className="truncate text-[var(--dash-fg-muted)]">{label}</dt>
      <dd className="shrink-0 font-semibold text-[var(--dash-fg)] tabular-nums">{value}</dd>
    </div>
  );
}

function TargetEditor({
  initial,
  unitName,
  saving,
  onSave,
  onCancel,
  onClear,
}: {
  initial: number | null;
  unitName: string;
  saving: boolean;
  onSave: (value: number) => void;
  onCancel: () => void;
  onClear?: () => void;
}) {
  const t = useTranslations('dealership.dashboard');
  const [text, setText] = useState(initial === null ? '' : String(initial));
  const [error, setError] = useState<string | null>(null);

  function submit() {
    const raw = text.trim();
    if (raw === '') {
      setError(t('target.invalid'));
      return;
    }
    const value = Number(raw);
    if (
      !Number.isInteger(value) ||
      !Number.isFinite(value) ||
      value < MIN_TARGET ||
      value > MAX_TARGET
    ) {
      setError(t('target.invalid'));
      return;
    }
    setError(null);
    onSave(value);
  }

  return (
    <form
      className="flex min-w-0 flex-col gap-1"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <label className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-[11px] font-medium text-[var(--dash-fg-muted)]">
          {t('target.setLabel', { unit: unitName })}
        </span>
        <input
          type="number"
          inputMode="numeric"
          min={MIN_TARGET}
          max={MAX_TARGET}
          step={1}
          autoFocus
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={t('target.placeholder')}
          className="min-w-0 rounded-lg border border-[var(--dash-border)] bg-[var(--dash-surface)] px-2 py-1 text-xs font-semibold text-[var(--dash-fg)] tabular-nums focus-visible:outline-2 focus-visible:outline-[var(--focus,var(--dash-primary))]"
          aria-invalid={error !== null}
        />
      </label>
      {error && (
        <p role="alert" className="truncate text-[11px] font-medium text-[var(--dash-danger)]">
          {error}
        </p>
      )}
      <div className="flex min-w-0 flex-wrap items-center gap-1">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-7 items-center gap-1 rounded-lg bg-[var(--dash-purple-accent)] px-2 text-[11px] font-semibold text-[var(--dash-primary-fg,white)] hover:opacity-90 disabled:opacity-50"
        >
          <Check aria-hidden className="size-3" /> {t('target.save')}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--dash-border)] px-2 text-[11px] font-semibold text-[var(--dash-fg-muted)] hover:bg-[var(--dash-surface-muted,var(--dash-border))] disabled:opacity-50"
        >
          <X aria-hidden className="size-3" /> {t('target.cancel')}
        </button>
        {onClear && initial !== null && (
          <button
            type="button"
            onClick={onClear}
            disabled={saving}
            className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-[var(--dash-danger)] hover:bg-[var(--dash-danger-soft)] disabled:opacity-50"
          >
            <Trash2 aria-hidden className="size-3" /> {t('target.clear')}
          </button>
        )}
      </div>
    </form>
  );
}
