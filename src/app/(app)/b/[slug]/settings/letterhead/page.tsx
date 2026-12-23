import { lookupBusiness } from '@/core/module-system/business-context';
import { settingsSections } from '@/core/settings/access';
import { LetterheadSection } from '@/core/settings/letterhead-section';
import { Forbidden } from '@/core/ui/forbidden';

/**
 * Settings → Letterhead: the head this business prints on its documents. Owner only
 * (`settings.manage`); the UI gate here is a convenience, the API checks every call.
 */
export default async function SettingsLetterheadPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const lookup = await lookupBusiness(slug);
  if (lookup.status !== 'ok') return null;
  const sections = settingsSections(lookup.business.permissions);
  if (!sections.any) return null; // layout shows 403
  if (!sections.letterhead) return <Forbidden />;
  return <LetterheadSection slug={slug} businessId={lookup.business.id} />;
}
