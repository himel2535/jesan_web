import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { PurchasesReport } from '@/modules/dealership/reports/purchases-report';
import { PageHeader } from '@/core/ui/page-header';

export default async function PurchasesReportPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, { allOf: ['report.view', 'purchase.view'] });
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.reports.purchases');
  return (
    <>
      <PageHeader title={t('title')} />
      <PurchasesReport slug={slug} businessId={gate.business.id} />
    </>
  );
}
