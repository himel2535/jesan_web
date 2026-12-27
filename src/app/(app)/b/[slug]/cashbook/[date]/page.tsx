import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { CashBookDayDetailView } from '@/modules/dealership/cash-book/day-detail-view';
import { dealershipPage } from '@/modules/dealership/master-data/guard';
import { PageHeader } from '@/core/ui/page-header';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default async function CashBookDayPage({
  params,
}: {
  params: Promise<{ slug: string; date: string }>;
}) {
  const { slug, date } = await params;
  if (!DATE_RE.test(date)) notFound();
  const gate = await dealershipPage(slug, 'cashbook.view');
  if (!gate.ok) return gate.element;
  const t = await getTranslations('dealership.cashBook.dayDetail');
  const tf = await getTranslations('dealership.cashBook');
  return (
    <>
      <PageHeader
        title={t('title', { date })}
        description={tf('description', { business: gate.name })}
      />
      <CashBookDayDetailView slug={slug} businessId={gate.business.id} date={date} />
    </>
  );
}
