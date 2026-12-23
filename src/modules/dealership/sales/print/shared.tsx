'use client';

import { Printer } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useCan } from '@/core/auth/can';
import { useCurrentBusiness } from '@/core/auth/session-context';
import { localizedName } from '@/core/auth/types';
import { businessToday } from '@/core/i18n/format';
import { useFormat } from '@/core/i18n/use-format';
import { absoluteMoney, isNegativeMoney } from '@/core/lib/money';
import { useCurrentLetterhead } from '@/core/print/letterhead';
import { cn } from '@/core/ui/cn';
import { useCustomer } from '../../master-data/api';
import { useNameOf } from '../../master-data/shared/display';
import type { CustomerRef } from '../types';

/**
 * The customer's own record (phone, address and — with `customer.due.view` — the balance), which
 * the delivery and collection responses do not carry. Without `customer.view` nothing is fetched
 * and the sheet simply prints the name and code it already has.
 */
export function usePrintCustomer(
  slug: string,
  businessId: string,
  customer: CustomerRef | undefined,
) {
  const allowed = useCan('customer.view');
  const enabled = allowed && Boolean(customer);
  const query = useCustomer(slug, businessId, customer?.id ?? '', enabled);
  return { isPending: enabled && query.isPending, record: query.data };
}

/** Name, code, phone and address of the party a sheet is made out to. */
export function useCustomerLines() {
  const nameOf = useNameOf();
  return (
    customer: CustomerRef,
    record?: { phone: string; address: string | null; area: string | null },
  ) => {
    const place = [record?.address, record?.area].filter(Boolean).join(', ');
    return [nameOf(customer), customer.code, record?.phone, place || null];
  };
}

/**
 * The "From" block of the party statement, which has a header of its own rather than the
 * printed letterhead: the business's own head when it has one (its printed name, address and
 * numbers), else the group and the business, as before. The sheets that carry the letterhead
 * do not use this — their head already says who issued them, and saying it twice reads badly.
 */
export function useIssuerLines(): string[] {
  const tp = useTranslations('print');
  const locale = useLocale();
  const business = useCurrentBusiness();
  const { lines } = useCurrentLetterhead();
  if (lines.any) {
    return [lines.tradeName, lines.address, lines.phones.join(', ') || null].filter(
      (line): line is string => Boolean(line),
    );
  }
  return [tp('issuerName'), business ? localizedName(business, locale) : ''].filter(Boolean);
}
/**
 * The customer's balance as a printed line. Negative is an advance, so it prints as a positive
 * amount with the word; the date says the figure is today's, not the document's day (the API has
 * no balance-at-the-time, see DECISIONS.md).
 */
export function DueLine({ balance }: { balance: string }) {
  const t = useTranslations('dealership.sales.print');
  const tc = useTranslations('dealership.customers');
  const format = useFormat();
  const advance = isNegativeMoney(balance);
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-doc-border pt-2">
      <span className="text-sm text-doc-muted">
        {t('dueAsOf', { date: format.date(`${businessToday()}T00:00:00+06:00`) })}
      </span>
      <span className="text-sm font-bold tabular-nums">
        {format.money(advance ? absoluteMoney(balance) : balance)}
        {advance ? <span className="ml-2 font-medium">({tc('advance')})</span> : null}
      </span>
    </div>
  );
}

/**
 * The link to a record's printable sheet. `compact` is the icon-only form the lists use beside
 * "Details"; the record's number is in the accessible name either way.
 */
export function PrintLink({
  href,
  label,
  ariaLabel,
  compact = false,
}: {
  href: string;
  label: string;
  ariaLabel: string;
  compact?: boolean;
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      aria-label={ariaLabel}
      className={cn(
        'inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border text-sm font-medium text-fg hover:bg-surface-muted',
        compact ? 'justify-center px-3' : 'px-3',
      )}
    >
      <Printer aria-hidden className="size-4" />
      {compact ? null : label}
    </Link>
  );
}
