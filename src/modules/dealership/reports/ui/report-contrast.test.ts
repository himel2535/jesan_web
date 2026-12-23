import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Contrast of the report pages' colour tokens (`--rpt-*` in `.dash-scope`), with the formula of
 * the app-wide contrast test. Blocks are matched at the start of a line, so the light block never
 * picks up the dark one (`[data-theme='dark'] .dash-scope {` also ends in `.dash-scope {`).
 */
const css = readFileSync(resolve(process.cwd(), 'src/core/theme/tokens.css'), 'utf8');

function block(selector: string): Record<string, string> {
  const merged: Record<string, string> = {};
  const lines = css.split('\n');
  lines.forEach((line, index) => {
    if (line.trim() !== `${selector} {`) return;
    for (let i = index + 1; i < lines.length && !lines[i]!.trim().startsWith('}'); i += 1) {
      const m = /--([\w-]+):\s*([^;]+);/.exec(lines[i]!);
      if (m) merged[m[1]!] = m[2]!.trim();
    }
  });
  return merged;
}

function luminance(hex: string): number {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match?.[1]) throw new Error(`expected #rrggbb, got ${hex}`);
  const [r = 0, g = 0, b = 0] = [0, 2, 4]
    .map((i) => parseInt(match[1]!.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const HUES = ['blue', 'green', 'purple', 'orange', 'aqua', 'pink', 'indigo'] as const;
const THEMES = {
  light: '.dash-scope',
  dark: "[data-theme='dark'] .dash-scope",
  system: "[data-theme='system'] .dash-scope",
  night: "[data-theme='night'] .dash-scope",
  glass: "[data-theme='glass'] .dash-scope",
} as const;

describe.each(Object.entries(THEMES))('report tokens (%s)', (_name, selector) => {
  // The system-dark block only carries the report tokens; the rest comes from the dark one.
  // Glass is a light theme: what it does not set comes from the light one.
  const under = selector === THEMES.glass ? THEMES.light : THEMES.dark;
  const t = { ...block(under), ...block(selector) };
  const base = selector === THEMES.light ? block(THEMES.light) : t;
  const get = (key: string) => {
    const value = base[key] ?? t[key];
    if (!value) throw new Error(`missing --${key} in ${selector}`);
    return value;
  };

  it('text reads on the card, the totals band, the due card and the dues card (≥ 4.5:1)', () => {
    expect(contrast(get('dash-fg'), get('rpt-card-bg'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('dash-fg-muted'), get('rpt-card-bg'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('rpt-total-fg'), get('rpt-total-bg'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('rpt-due-fg'), get('rpt-due-bg'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('dash-fg'), get('rpt-due-bg'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('dash-fg'), get('rpt-danger-bg'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('dash-danger'), get('rpt-danger-bg'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('dash-fg'), get('rpt-chip-bg'))).toBeGreaterThanOrEqual(4.5);
  });

  it('"vs last period" reads on the card (≥ 4.5:1)', () => {
    expect(contrast(get('dash-success'), get('rpt-card-bg'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('dash-danger'), get('rpt-card-bg'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('dash-success'), get('rpt-due-bg'))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(HUES)('%s: the glyph reads on its disc, the trend line on the card (≥ 3:1)', (hue) => {
    expect(contrast(get(`rpt-${hue}-ink`), get(`rpt-${hue}-disc`))).toBeGreaterThanOrEqual(3);
    expect(contrast(get(`rpt-${hue}-ink`), get('rpt-card-bg'))).toBeGreaterThanOrEqual(3);
    // Glass fills the disc with the ink and draws the glyph white (glass.css).
    if (selector === THEMES.glass)
      expect(contrast('#ffffff', get(`rpt-${hue}-ink`))).toBeGreaterThanOrEqual(3);
  });
});
