/**
 * Shared accent hues for cards outside any one module (e.g. the Enterprise Dashboard). Each hue
 * points the card's generic `--biz-*` variables at that hue's tokens (`src/core/theme/tokens.css`,
 * contrast-tested in `dash-contrast.test.ts`), so one card component paints every hue. Kept in
 * core so core never imports a module.
 */
export type DashHue = 'blue' | 'green' | 'purple' | 'orange';

export const DASH_HUES: readonly DashHue[] = ['blue', 'green', 'purple', 'orange'];

export const DASH_HUE_VARS: Record<DashHue, string> = {
  blue: '[--biz-primary:var(--biz-blue-primary)] [--biz-secondary:var(--biz-blue-secondary)] [--biz-light:var(--biz-blue-light)] [--biz-badge:var(--biz-blue-badge)] [--biz-ink:var(--biz-blue-ink)]',
  green:
    '[--biz-primary:var(--biz-green-primary)] [--biz-secondary:var(--biz-green-secondary)] [--biz-light:var(--biz-green-light)] [--biz-badge:var(--biz-green-badge)] [--biz-ink:var(--biz-green-ink)]',
  purple:
    '[--biz-primary:var(--biz-purple-primary)] [--biz-secondary:var(--biz-purple-secondary)] [--biz-light:var(--biz-purple-light)] [--biz-badge:var(--biz-purple-badge)] [--biz-ink:var(--biz-purple-ink)]',
  orange:
    '[--biz-primary:var(--biz-orange-primary)] [--biz-secondary:var(--biz-orange-secondary)] [--biz-light:var(--biz-orange-light)] [--biz-badge:var(--biz-orange-badge)] [--biz-ink:var(--biz-orange-ink)]',
};

export function hueForIndex(index: number): DashHue {
  const hue = DASH_HUES[index % DASH_HUES.length];
  if (!hue) throw new Error('unreachable: DASH_HUES is non-empty');
  return hue;
}
