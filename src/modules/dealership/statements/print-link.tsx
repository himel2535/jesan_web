'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { PrintLink } from '../sales/print/shared';

/** "Print" on a list or a statement page: the same filters, every row, as a sheet. */
export function ListPrintLink() {
  const t = useTranslations('dealership.statements');
  const pathname = usePathname();
  const next = new URLSearchParams(useSearchParams().toString());
  next.delete('page');
  const qs = next.toString();
  return (
    <PrintLink
      href={`${pathname}/print${qs ? `?${qs}` : ''}`}
      label={t('print')}
      ariaLabel={t('print')}
    />
  );
}

/** "Print statement" on a customer's, supplier's, investor's or loan's own page. */
export function StatementPrintLink({ href }: { href: string }) {
  const t = useTranslations('dealership.statements');
  return <PrintLink href={href} label={t('statement')} ariaLabel={t('statement')} />;
}
