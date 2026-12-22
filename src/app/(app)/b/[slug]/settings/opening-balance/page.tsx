import { redirect } from 'next/navigation';

/** The page moved to Capital & fund; old bookmarks still work. */
export default async function SettingsOpeningBalancePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  redirect(`/b/${encodeURIComponent(slug)}/capital/opening-balance`);
}
