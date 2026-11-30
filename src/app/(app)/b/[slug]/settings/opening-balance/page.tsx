import { can } from '@/core/auth/permissions';
import { lookupBusiness } from '@/core/module-system/business-context';
import { Forbidden } from '@/core/ui/forbidden';
import { dealershipManifest } from '@/modules/dealership/manifest';
import { OpeningBalancesSection } from '@/modules/dealership/opening-balances/opening-balances-section';

const PERMISSION = { anyOf: ['opening.balance.view', 'opening.balance.manage'] } as const;

export default async function SettingsOpeningBalancePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const lookup = await lookupBusiness(slug);
  if (lookup.status !== 'ok') return null;
  if (lookup.business.type !== dealershipManifest.type) return <Forbidden />;
  if (!can(lookup.business.permissions, PERMISSION)) return <Forbidden />;
  return <OpeningBalancesSection slug={slug} businessId={lookup.business.id} />;
}
