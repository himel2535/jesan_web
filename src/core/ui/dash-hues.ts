/**
 * Shared accent hues for cards outside any one module (e.g. the Enterprise Dashboard). Reuses the
 * same `--dash-*` tokens and hues (`src/core/theme/tokens.css`, contrast-tested in
 * `dash-contrast.test.ts`) that `src/modules/dealership/dashboard/kpi-tile.tsx` already uses, kept
 * as a separate constant here so core never imports a module.
 */
export type DashHue = 'blue' | 'green' | 'purple' | 'orange';

export const DASH_HUES: readonly DashHue[] = ['blue', 'green', 'purple', 'orange'];

export const DASH_HUE_CLASSES: Record<DashHue, { border: string; iconBg: string }> = {
  blue: {
    border: 'border-l-[var(--dash-blue-accent)]',
    iconBg: 'bg-[var(--dash-blue-icon-bg)] text-[var(--dash-blue-accent)]',
  },
  green: {
    border: 'border-l-[var(--dash-green-accent)]',
    iconBg: 'bg-[var(--dash-green-icon-bg)] text-[var(--dash-green-accent)]',
  },
  purple: {
    border: 'border-l-[var(--dash-purple-accent)]',
    iconBg: 'bg-[var(--dash-purple-icon-bg)] text-[var(--dash-purple-accent)]',
  },
  orange: {
    border: 'border-l-[var(--dash-orange-accent)]',
    iconBg: 'bg-[var(--dash-orange-icon-bg)] text-[var(--dash-orange-accent)]',
  },
};

export function hueForIndex(index: number): DashHue {
  const hue = DASH_HUES[index % DASH_HUES.length];
  if (!hue) throw new Error('unreachable: DASH_HUES is non-empty');
  return hue;
}
