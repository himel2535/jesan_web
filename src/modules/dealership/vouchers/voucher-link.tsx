'use client';

import { useTranslations } from 'next-intl';
import { PrintLink } from '../sales/print/shared';

/**
 * The "Print voucher" button of a record. `path` is the record's own page under the business;
 * the voucher is its `/voucher` child. `compact` is the icon-only form for list rows.
 */
export function VoucherLink({
  slug,
  path,
  code,
  compact,
}: {
  slug: string;
  path: string;
  code: string;
  compact?: boolean;
}) {
  const t = useTranslations('dealership.vouchers');
  return (
    <PrintLink
      href={`/b/${encodeURIComponent(slug)}/${path}/voucher`}
      label={t('print')}
      ariaLabel={t('printFor', { code })}
      compact={compact}
    />
  );
}
