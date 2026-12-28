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
    accentStripe: string;
  }
> = {
  blue: {
    cardBg: 'border-[var(--dash-blue-card-border)] bg-[var(--dash-blue-card-bg)]',
    iconBg: 'bg-[var(--dash-blue-icon-bg)] text-[var(--dash-blue-accent)]',
    fadeGradient:
      'bg-gradient-to-r from-[var(--dash-blue-card-bg)] via-[var(--dash-blue-card-bg)]/90 to-transparent',
    accentStripe: 'bg-[var(--dash-blue-accent)]',
  },
  green: {
    cardBg: 'border-[var(--dash-green-card-border)] bg-[var(--dash-green-card-bg)]',
    iconBg: 'bg-[var(--dash-green-icon-bg)] text-[var(--dash-green-accent)]',
    fadeGradient:
      'bg-gradient-to-r from-[var(--dash-green-card-bg)] via-[var(--dash-green-card-bg)]/90 to-transparent',
    accentStripe: 'bg-[var(--dash-green-accent)]',
  },
  purple: {
    cardBg: 'border-[var(--dash-purple-card-border)] bg-[var(--dash-purple-card-bg)]',
    iconBg: 'bg-[var(--dash-purple-icon-bg)] text-[var(--dash-purple-accent)]',
    fadeGradient:
      'bg-gradient-to-r from-[var(--dash-purple-card-bg)] via-[var(--dash-purple-card-bg)]/90 to-transparent',
    accentStripe: 'bg-[var(--dash-purple-accent)]',
  },
  orange: {
    cardBg: 'border-[var(--dash-orange-card-border)] bg-[var(--dash-orange-card-bg)]',
    iconBg: 'bg-[var(--dash-orange-icon-bg)] text-[var(--dash-orange-accent)]',
    fadeGradient:
      'bg-gradient-to-r from-[var(--dash-orange-card-bg)] via-[var(--dash-orange-card-bg)]/90 to-transparent',
    accentStripe: 'bg-[var(--dash-orange-accent)]',
  },
};

export function hueForIndex(index: number): DashHue {
  const hue = DASH_HUES[index % DASH_HUES.length];
  if (!hue) throw new Error('unreachable: DASH_HUES is non-empty');
  return hue;
}
