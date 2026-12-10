'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';

/**
 * A small sponsor line at the bottom of the Cash Flow panel. The CodTox logo
 * is rendered through `next/image` so it stays crisp on high-dpi screens;
 * `currentColor` inside the SVG means it reads in both light and dark themes.
 * Kept purposely small and muted — it is a credit, not an action.
 */
export function SponsorBadge() {
  const t = useTranslations('dealership.dashboard');
  return (
    <div className="flex min-w-0 items-center justify-center gap-1.5 pt-1 text-[10px] text-[var(--dash-fg-muted)]">
      <Image
        src="/brand/codtox.svg"
        width={56}
        height={12}
        alt={t('cashFlow.sponsorLogoAlt')}
        className="h-3 w-auto opacity-80"
      />
      <span className="truncate">{t('cashFlow.sponsor')}</span>
    </div>
  );
}
