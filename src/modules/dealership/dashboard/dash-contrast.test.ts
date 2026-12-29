import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Contrast of the dashboard's own colour tokens (`.dash-scope`). The app-wide contrast test only
 * reads `:root` and `[data-theme]`, so the dashboard pairs are checked here, with the same formula.
 */
const css = readFileSync(resolve(process.cwd(), 'src/core/theme/tokens.css'), 'utf8');
const glassCss = readFileSync(resolve(process.cwd(), 'src/core/theme/glass.css'), 'utf8');

/**
 * Every block for `selector`, merged in source order: later blocks override earlier ones. Matched
 * from the start of a line, so `.dash-scope` never picks up `[data-theme='dark'] .dash-scope`.
 */
function block(selector: string): Record<string, string> {
  const merged: Record<string, string> = {};
  let from = 0;
  for (;;) {
    const at = css.indexOf(`\n${selector} {`, from);
    if (at < 0) break;
    const start = at + 1;
    const open = css.indexOf('{', start);
    const body = css.slice(open + 1, css.indexOf('}', open));
    for (const m of body.matchAll(/--([\w-]+):\s*([^;]+);/g))
      merged[m[1] ?? ''] = (m[2] ?? '').trim();
    from = open + 1;
  }
  if (Object.keys(merged).length === 0) throw new Error(`selector not found: ${selector}`);
  return merged;
}

function luminance(hex: string): number {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match?.[1]) throw new Error(`expected #rrggbb, got ${hex}`);
  const channels = [0, 2, 4].map((i) => parseInt(match[1]!.slice(i, i + 2), 16) / 255);
  const [r = 0, g = 0, b = 0] = channels.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const HUES = ['blue', 'green', 'purple', 'orange'] as const;
const THEMES = {
  light: '.dash-scope',
  dark: "[data-theme='dark'] .dash-scope",
  night: "[data-theme='night'] .dash-scope",
  glass: "[data-theme='glass'] .dash-scope",
} as const;

describe.each(Object.entries(THEMES))('dashboard contrast (%s)', (_name, selector) => {
  // Glass is a light theme: what it does not set comes from the base block.
  const t = selector.includes('glass')
    ? { ...block('.dash-scope'), ...block(selector) }
    : block(selector);
  const get = (key: string) => {
    const value = t[key];
    if (!value) throw new Error(`missing --${key} in ${selector}`);
    return value;
  };

  it.each(HUES)('%s: primary and muted text read on the soft card (≥ 4.5:1)', (hue) => {
    const card = get(`dash-${hue}-card-bg`);
    expect(contrast(get('dash-fg'), card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('dash-fg-muted'), card)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(HUES)('%s: business card text, badge and initials read (≥ 4.5:1 / 3:1)', (hue) => {
    const card = get(`biz-${hue}-light`);
    expect(contrast(get('dash-fg'), card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('dash-fg-muted'), card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get(`biz-${hue}-ink`), get(`biz-${hue}-badge`))).toBeGreaterThanOrEqual(4.5);
    // Initials are 20px bold (large text): 3:1.
    expect(contrast(get('dash-icon-fg'), get(`biz-${hue}-primary`))).toBeGreaterThanOrEqual(3);
    expect(contrast(get(`biz-${hue}-ink`), get('biz-arrow-bg'))).toBeGreaterThanOrEqual(3);
  });

  it.each(HUES)('%s: the accent glyph reads on its icon disc (≥ 3:1, non-text)', (hue) => {
    expect(contrast(get(`dash-${hue}-accent`), get(`dash-${hue}-icon-bg`))).toBeGreaterThanOrEqual(
      3,
    );
  });

  it('the teal card: text reads on it and the white glyph on its solid disc', () => {
    const card = get('dash-aqua-card-bg');
    expect(contrast(get('dash-fg'), card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('dash-fg-muted'), card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('dash-icon-fg'), get('dash-aqua-icon-bg'))).toBeGreaterThanOrEqual(3);
  });

  it('growth text (success, danger) reads on the card and the surface (≥ 4.5:1)', () => {
    for (const hue of HUES) {
      const card = get(`dash-${hue}-card-bg`);
      expect(contrast(get('dash-success'), card)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(get('dash-danger'), card)).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(get('dash-success'), get('dash-surface'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('dash-danger'), get('dash-surface'))).toBeGreaterThanOrEqual(4.5);
  });

  it('the selected-pill text reads on the filled primary (≥ 4.5:1)', () => {
    expect(contrast(get('dash-icon-fg'), get('dash-primary-fill'))).toBeGreaterThanOrEqual(4.5);
  });

  it('the uncosted-stock warning reads on the card it sits on (≥ 4.5:1)', () => {
    expect(contrast(get('dash-warning'), get('dash-green-card-bg'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('dash-warning'), get('dash-surface'))).toBeGreaterThanOrEqual(4.5);
  });

  it('the danger text reads on its own soft background (≥ 4.5:1)', () => {
    expect(contrast(get('dash-danger'), get('dash-danger-soft'))).toBeGreaterThanOrEqual(4.5);
  });

  it('the primary text colour reads on the surface (≥ 4.5:1)', () => {
    expect(contrast(get('dash-primary'), get('dash-surface'))).toBeGreaterThanOrEqual(4.5);
  });

  // Detail pages (src/core/ui/detail-page.tsx) use the same tokens.
  it('detail pages: status pills read on their soft backgrounds (≥ 4.5:1)', () => {
    expect(contrast(get('dash-success'), get('dash-green-card-bg'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('dash-danger'), get('dash-danger-soft'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('dash-warning'), get('dash-orange-card-bg'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('dash-fg-muted'), get('dash-border'))).toBeGreaterThanOrEqual(4.5);
  });

  it('detail pages: text on the void note and the surface (≥ 4.5:1)', () => {
    expect(contrast(get('dash-fg'), get('dash-danger-soft'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('dash-fg-muted'), get('dash-danger-soft'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('dash-fg'), get('dash-surface'))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(get('dash-fg-muted'), get('dash-surface'))).toBeGreaterThanOrEqual(4.5);
  });

  it('detail pages: the hero icon and section accents show on the surface (≥ 3:1)', () => {
    expect(contrast(get('dash-blue-accent'), get('dash-surface'))).toBeGreaterThanOrEqual(3);
  });
});

describe('glass theme: deep discs, badges and boxes', () => {
  const t = { ...block('.dash-scope'), ...block("[data-theme='glass'] .dash-scope") };
  const on = (text: string, background: string) => contrast(t[text]!, t[background]!);

  it('white glyphs read on every disc and badge, also on the sales disc of each row (≥ 3:1)', () => {
    for (const hue of ['blue', 'green', 'purple', 'orange'])
      expect(contrast('#ffffff', t[`dash-${hue}-disc`]!)).toBeGreaterThanOrEqual(3);
    for (const hue of ['blue', 'green', 'purple', 'orange', 'danger'])
      expect(on(`dash-${hue}-badge-fg`, `dash-${hue}-badge-bg`)).toBeGreaterThanOrEqual(3);
    const rows = [...glassCss.matchAll(/--dash-green-disc: (#[0-9a-f]{6});/g)].map((m) => m[1]!);
    expect(rows).toHaveLength(3);
    for (const disc of rows) expect(contrast('#ffffff', disc)).toBeGreaterThanOrEqual(3);
  });

  it('text reads on the boxes inside a panel, the pills and the target button (≥ 4.5:1)', () => {
    for (const box of ['dash-blue-box-bg', 'dash-green-box-bg', 'dash-orange-card-bg'])
      for (const text of ['dash-fg', 'dash-fg-muted'])
        expect(on(text, box), `${text} on ${box}`).toBeGreaterThanOrEqual(4.5);
    expect(on('dash-due-fg', 'dash-danger-soft')).toBeGreaterThanOrEqual(4.5);
    expect(on('dash-pill-fg', 'dash-bg')).toBeGreaterThanOrEqual(4.5);
    expect(on('dash-purple-btn-fg', 'dash-purple-btn-bg')).toBeGreaterThanOrEqual(4.5);
  });

  it('chart series and lines show on the panel (≥ 3:1), last year may be fainter', () => {
    for (const line of ['collection', 'sales', 'purchase', 'line'])
      expect(on(`dash-chart-${line}`, 'dash-surface')).toBeGreaterThanOrEqual(3);
  });
});

describe('night theme: the roles it sets apart', () => {
  const t = block("[data-theme='night'] .dash-scope");
  const on = (text: string, background: string) => contrast(t[text]!, t[background]!);

  it('text reads on the boxes inside a panel (≥ 4.5:1)', () => {
    for (const box of ['dash-blue-box-bg', 'dash-green-box-bg', 'dash-target-bg', 'dash-surface'])
      for (const text of ['dash-fg', 'dash-fg-muted', 'dash-success', 'dash-danger'])
        expect(on(text, box), `${text} on ${box}`).toBeGreaterThanOrEqual(4.5);
    expect(on('dash-due-fg', 'dash-danger-soft')).toBeGreaterThanOrEqual(4.5);
    expect(on('dash-today-fg', 'dash-orange-card-bg')).toBeGreaterThanOrEqual(4.5);
    expect(on('dash-pill-fg', 'dash-bg')).toBeGreaterThanOrEqual(4.5);
    expect(on('dash-pill-fg', 'dash-surface')).toBeGreaterThanOrEqual(4.5);
    expect(on('dash-purple-btn-fg', 'dash-purple-btn-bg')).toBeGreaterThanOrEqual(4.5);
    expect(on('dash-primary-fg', 'dash-purple-accent')).toBeGreaterThanOrEqual(4.5);
    expect(on('dash-purple-accent', 'dash-purple-card-bg')).toBeGreaterThanOrEqual(4.5);
  });

  it('glyphs show on their badge or disc, and chart series on the panel (≥ 3:1)', () => {
    for (const hue of ['blue', 'green', 'purple', 'orange', 'danger'])
      expect(on(`dash-${hue}-badge-fg`, `dash-${hue}-badge-bg`)).toBeGreaterThanOrEqual(3);
    for (const hue of ['pink', 'aqua', 'indigo'])
      expect(on(`dash-${hue}-accent`, `dash-${hue}-icon-bg`)).toBeGreaterThanOrEqual(3);
    for (const line of ['collection', 'sales', 'purchase', 'line', 'line-previous'])
      expect(on(`dash-chart-${line}`, 'dash-surface')).toBeGreaterThanOrEqual(3);
  });

  it.each(['pink', 'indigo'])('%s: text reads on the card (≥ 4.5:1)', (hue) => {
    for (const text of ['dash-fg', 'dash-fg-muted', 'dash-success', 'dash-danger'])
      expect(on(text, `dash-${hue}-card-bg`)).toBeGreaterThanOrEqual(4.5);
  });
});
