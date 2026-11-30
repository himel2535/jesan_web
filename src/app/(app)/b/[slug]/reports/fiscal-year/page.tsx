import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { FiscalYearReport } from '@/modules/dealership/reports/fiscal-year-report';
import { PageHeader } from '@/core/ui/page-header';

export default async function FiscalYearReportPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'report.view');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.reports.fiscalYear');
  return (
    <>
      <PageHeader title={t('title')} />
      <FiscalYearReport slug={slug} businessId={gate.business.id} />
    </>
  );
}
