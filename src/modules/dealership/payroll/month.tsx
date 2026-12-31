'use client';

import { useTranslations } from 'next-intl';
import { useFormat } from '@/core/i18n/use-format';
import { businessToday } from '@/core/i18n/format';
import { FilterSelect } from '@/core/ui/filter-bar';
import { Field, inputClass } from '@/core/ui/text-field';

/** This month in the business's time zone, as the API writes it (`YYYY-MM`). */
export function useThisMonth(): string {
  return businessToday().slice(0, 7);
}

/** `2026-07` → "Jul 2026" / "জুলাই ২০২৬", through the one formatter. */
export function useMonthLabel() {
  const format = useFormat();
  return (month: string) =>
    format.date(`${month}-01T00:00:00+06:00`, { month: 'short', year: 'numeric' });
}

/** The months a business may pick: this one and the two years behind it, newest first. */
function monthsBack(from: string, count = 30): string[] {
  const [y, m] = from.split('-').map(Number);
  const out: string[] = [];
  let year = y!;
  let month = m!;
  for (let i = 0; i < count; i += 1) {
    out.push(`${year}-${String(month).padStart(2, '0')}`);
    month -= 1;
    if (month === 0) {
      month = 12;
      year -= 1;
    }
  }
  return out;
}

/**
 * Which month's salary. A plain list, not a free date: the API takes `YYYY-MM` and a typo there
 * would book a month that does not exist.
 */
export function MonthField({
  id,
  label,
  value,
  onChange,
  hint,
  error,
  allowEmpty = false,
  emptyLabel,
  asFilter = true,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
  allowEmpty?: boolean;
  emptyLabel?: string;
  /** In a toolbar it is a FilterSelect (chip and clearing); in a form a plain field. */
  asFilter?: boolean;
}) {
  const monthLabel = useMonthLabel();
  const thisMonth = useThisMonth();
  // A month already chosen stays pickable even if it is older than the list.
  const months = monthsBack(thisMonth);
  const options = value && !months.includes(value) ? [value, ...months] : months;

  const children = (
    <>
      {allowEmpty ? <option value="">{emptyLabel}</option> : null}
      {options.map((m) => (
        <option key={m} value={m}>
          {monthLabel(m)}
        </option>
      ))}
    </>
  );

  if (asFilter) {
    return (
      <FilterSelect id={id} label={label} value={value} onChange={onChange}>
        {children}
      </FilterSelect>
    );
  }
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={Boolean(error) || undefined}
        className={inputClass}
      >
        {children}
      </select>
    </Field>
  );
}

/** The month shown in a heading, for a page that is about one month. */
export function MonthHeading({ month }: { month: string }) {
  const monthLabel = useMonthLabel();
  const t = useTranslations('dealership.payroll.salary');
  return <span>{t('detail.forMonth', { month: monthLabel(month) })}</span>;
}
