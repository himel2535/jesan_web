/**
 * Shared accent hues for cards outside any one module (e.g. the Enterprise Dashboard). Reuses the
 * same `--dash-*` tokens and hues (`src/core/theme/tokens.css`, contrast-tested in
 * `dash-contrast.test.ts`) that `src/modules/dealership/dashboard/kpi-tile.tsx` already uses, kept
 * as a separate constant here so core never imports a module.
 */
export type DashHue = 'blue' | 'green' | 'purple' | 'orange';

export const DASH_HUES: readonly DashHue[] = ['blue', 'green', 'purple', 'orange'];

export const DASH_HUE_CLASSES: Record<
  DashHue,
  {
    cardBg: string;
    iconBg: string;
    fadeGradient: string;
    accentBorder: string;
  }
> = {
  blue: {
    cardBg: 'bg-[var(--dash-blue-card-bg)]',
    iconBg: 'bg-[var(--dash-blue-icon-bg)] text-[var(--dash-blue-accent)]',
    fadeGradient:
      'bg-gradient-to-r from-[var(--dash-blue-card-bg)] via-[var(--dash-blue-card-bg)]/85 to-transparent',
    accentBorder: 'border-[1.5px] border-[var(--dash-blue-accent)]/40',
  },
  green: {
    cardBg: 'bg-[var(--dash-green-card-bg)]',
    iconBg: 'bg-[var(--dash-green-icon-bg)] text-[var(--dash-green-accent)]',
    fadeGradient:
      'bg-gradient-to-r from-[var(--dash-green-card-bg)] via-[var(--dash-green-card-bg)]/85 to-transparent',
    accentBorder: 'border-[1.5px] border-[var(--dash-green-accent)]/40',
  },
  purple: {
    cardBg: 'bg-[var(--dash-purple-card-bg)]',
    iconBg: 'bg-[var(--dash-purple-icon-bg)] text-[var(--dash-purple-accent)]',
    fadeGradient:
      'bg-gradient-to-r from-[var(--dash-purple-card-bg)] via-[var(--dash-purple-card-bg)]/85 to-transparent',
    accentBorder: 'border-[1.5px] border-[var(--dash-purple-accent)]/40',
  },
  orange: {
    cardBg: 'bg-[var(--dash-orange-card-bg)]',
    iconBg: 'bg-[var(--dash-orange-icon-bg)] text-[var(--dash-orange-accent)]',
    fadeGradient:
      'bg-gradient-to-r from-[var(--dash-orange-card-bg)] via-[var(--dash-orange-card-bg)]/85 to-transparent',
    accentBorder: 'border-[1.5px] border-[var(--dash-orange-accent)]/40',
  },
};

export function hueForIndex(index: number): DashHue {
  const hue = DASH_HUES[index % DASH_HUES.length];
  if (!hue) throw new Error('unreachable: DASH_HUES is non-empty');
  return hue;
}
