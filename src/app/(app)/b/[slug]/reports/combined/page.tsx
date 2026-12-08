import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { CombinedReport } from '@/modules/dealership/reports/combined-report';
import { PageHeader } from '@/core/ui/page-header';

export default async function CombinedReportPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, 'report.view');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.reports.combined');
  return (
    <>
      <PageHeader title={t('title')} />
      <CombinedReport slug={slug} businessId={gate.business.id} />
    </>
  );
}
