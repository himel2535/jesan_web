/** The report pages' hues (tokens `--rpt-<hue>-disc` / `--rpt-<hue>-ink`, light and dark). */
export type ReportHue = 'blue' | 'green' | 'purple' | 'orange' | 'aqua' | 'pink' | 'indigo';

/** Pale disc behind a glyph in the hue's strong ink. */
export const DISC: Record<ReportHue, string> = {
  blue: 'bg-[var(--rpt-blue-disc)] text-[var(--rpt-blue-ink)]',
  green: 'bg-[var(--rpt-green-disc)] text-[var(--rpt-green-ink)]',
  purple: 'bg-[var(--rpt-purple-disc)] text-[var(--rpt-purple-ink)]',
  orange: 'bg-[var(--rpt-orange-disc)] text-[var(--rpt-orange-ink)]',
  aqua: 'bg-[var(--rpt-aqua-disc)] text-[var(--rpt-aqua-ink)]',
  pink: 'bg-[var(--rpt-pink-disc)] text-[var(--rpt-pink-ink)]',
  indigo: 'bg-[var(--rpt-indigo-disc)] text-[var(--rpt-indigo-ink)]',
};

/** The hue's strong ink as the current colour (the trend line draws in `currentColor`). */
export const INK: Record<ReportHue, string> = {
  blue: 'text-[var(--rpt-blue-ink)]',
  green: 'text-[var(--rpt-green-ink)]',
  purple: 'text-[var(--rpt-purple-ink)]',
  orange: 'text-[var(--rpt-orange-ink)]',
  aqua: 'text-[var(--rpt-aqua-ink)]',
  pink: 'text-[var(--rpt-pink-ink)]',
  indigo: 'text-[var(--rpt-indigo-ink)]',
};
