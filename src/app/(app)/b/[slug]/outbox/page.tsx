import { notFound } from 'next/navigation';
import { lookupBusiness } from '@/core/module-system/business-context';
import { OutboxView } from '@/core/offline/outbox-view';

/** Outbox: queued offline items. Any business member can see their own queue. */
export default async function OutboxPage(props: { params: Promise<{ slug: string }> }) {
  const { slug } = await props.params;
  const lookup = await lookupBusiness(slug);
  if (lookup.status !== 'ok') notFound();
  return <OutboxView slug={slug} businessId={lookup.business.id} />;
}
