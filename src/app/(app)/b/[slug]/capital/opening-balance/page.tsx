import { getTranslations } from 'next-intl/server';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { OpeningBalancesSection } from '@/modules/dealership/opening-balances/opening-balances-section';
import { PageHeader } from '@/core/ui/page-header';

const PERMISSION = { anyOf: ['opening.balance.view', 'opening.balance.manage'] } as const;

export default async function CapitalOpeningBalancePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const gate = await dealershipPage(slug, PERMISSION);
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.openingBalances');
  return (
    <>
      <PageHeader title={t('title')} />
      <OpeningBalancesSection slug={slug} businessId={gate.business.id} />
    </>
  );
}
