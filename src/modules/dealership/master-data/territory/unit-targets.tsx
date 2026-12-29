'use client';

import { useLocale, useTranslations } from 'next-intl';
import { localizedName } from '@/core/auth/types';
import { useFormat } from '@/core/i18n/use-format';
import { cn } from '@/core/ui/cn';
import { useUnits } from '../api';
import type { SrUnitProgress, Unit } from '../types';

/**
 * The business's units (`GET product-units`): their names in the reader's language and their
 * decimals. A unit the settings no longer list shows as its key, so nothing breaks.
 */
export function useUnitNames(slug: string, businessId: string) {
  const locale = useLocale();
  const units = useUnits(slug, businessId);
  const items: Unit[] = units.data?.items ?? [];
  const find = (key: string) => items.find((unit) => unit.key === key);
  return {
    units: items,
    defaultUnitKey: units.data?.defaultUnitKey,
    isPending: units.isPending,
    nameOf: (key: string) => {
      const unit = find(key);
      return unit ? localizedName(unit, locale) : key;
    },
    decimalsOf: (key: string) => find(key)?.decimals ?? 0,
  };
}

/** "12 of 100 bags" (or "12 bags" with no target) and the API's percent as a bar. */
export function UnitAchieved({
  line,
  name,
  unitName,
}: {
  line: SrUnitProgress;
  /** The salesman's name, for the bar's label. */
  name: string;
  unitName: string;
}) {
  const t = useTranslations('dealership.srTargets');
  const format = useFormat();
  const delivered = format.quantity(line.delivered);
  return (
    <span className="block">
      <span className="block font-semibold whitespace-nowrap tabular-nums">
        {line.target !== null
          ? t('unitOf', { delivered, target: format.quantity(line.target), unit: unitName })
          : t('unitDelivered', { delivered, unit: unitName })}
      </span>
      <Progress value={line.progress} label={t('unitProgress', { name, unit: unitName })} />
    </span>
  );
}

/** Every unit of a salesman's month, one under the other; "Nothing delivered" when none. */
export function UnitLines({
  slug,
  businessId,
  lines,
  name,
}: {
  slug: string;
  businessId: string;
  lines: SrUnitProgress[];
  name: string;
}) {
  const t = useTranslations('dealership.srTargets');
  const { nameOf } = useUnitNames(slug, businessId);
  if (lines.length === 0) return <span className="text-fg-muted">{t('noDelivery')}</span>;
  return (
    <span className="block space-y-1">
      {lines.map((line) => (
        <UnitAchieved key={line.unitKey} line={line} name={name} unitName={nameOf(line.unitKey)} />
      ))}
    </span>
  );
}

/** The percent of a target the API worked out, as a bar under the amount; nothing without a target. */
export function Progress({ value, label }: { value: number | null; label: string }) {
  const format = useFormat();
  if (value === null) return null;
  return (
    <span className="mt-1 flex min-w-24 items-center gap-1.5">
      <span
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(value, 100)}
        className="h-2 flex-1 overflow-hidden rounded-full bg-surface-muted"
      >
        <span
          className={cn('block h-full rounded-full', value >= 100 ? 'bg-success' : 'bg-primary')}
          style={{ width: `${String(Math.min(value, 100))}%` }}
        />
      </span>
      <span className="text-xs text-fg-muted tabular-nums">
        {format.number(value)}
        {'%'}
      </span>
    </span>
  );
}
