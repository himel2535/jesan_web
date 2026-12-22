import { getTranslations } from 'next-intl/server';
import { can } from '@/core/auth/permissions';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { PageHeader } from '@/core/ui/page-header';
import { ReportsIndex } from '@/modules/dealership/reports/reports-index';

export default async function ReportsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'report.view');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.reports');
  const base = `/b/${encodeURIComponent(slug)}/reports`;
  const perms = gate.business.permissions;
  // Purchases and commission need their own permission too (the API checks both).
  const reports = [
    { path: 'combined', label: t('nav.combined'), hint: t('navHint.combined') },
    { path: 'sales', label: t('nav.sales'), hint: t('navHint.sales') },
    ...(can(perms, 'purchase.view')
      ? [{ path: 'purchases', label: t('nav.purchases'), hint: t('navHint.purchases') }]
      : []),
    { path: 'collections', label: t('nav.collections'), hint: t('navHint.collections') },
    { path: 'dues', label: t('nav.dues'), hint: t('navHint.dues') },
    { path: 'stock', label: t('nav.stock'), hint: t('navHint.stock') },
    { path: 'stock-movements', label: t('nav.stockMovements'), hint: t('navHint.stockMovements') },
    { path: 'expenses', label: t('nav.expenses'), hint: t('navHint.expenses') },
    ...(can(perms, 'commission.view')
      ? [{ path: 'commission', label: t('nav.commission'), hint: t('navHint.commission') }]
      : []),
    { path: 'fiscal-year', label: t('nav.fiscalYear'), hint: t('navHint.fiscalYear') },
    ...(can(perms, 'capital.view')
      ? [{ path: 'investment', label: t('nav.investment'), hint: t('navHint.investment') }]
      : []),
    ...(can(perms, 'customer.due.view') || can(perms, 'supplier.due.view')
      ? [{ path: 'statements', label: t('nav.statements'), hint: t('navHint.statements') }]
      : []),
  ];

  return (
    <>
      <PageHeader title={t('title')} description={t('description', { business: gate.name })} />
      <ReportsIndex base={base} label={t('title')} reports={reports} />
    </>
  );
}
