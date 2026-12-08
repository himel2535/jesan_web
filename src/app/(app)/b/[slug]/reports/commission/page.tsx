import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { CommissionReport } from '@/modules/dealership/reports/commission-report';
import { PageHeader } from '@/core/ui/page-header';

export default async function CommissionReportPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, { allOf: ['report.view', 'commission.view'] });
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.reports.commission');
  return (
    <>
      <PageHeader title={t('title')} />
      <CommissionReport slug={slug} businessId={gate.business.id} />
    </>
  );
}
