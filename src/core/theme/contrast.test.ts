import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(process.cwd(), 'src/core/theme/tokens.css'), 'utf8');

function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`selector not found: ${selector}`);
  const open = css.indexOf('{', start);
  const body = css.slice(open + 1, css.indexOf('}', open));
  return Object.fromEntries(
    [...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? '', (m[2] ?? '').trim()]),
  );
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

// [text, background] pairs the UI actually uses. WCAG AA for normal text: 4.5:1.
const pairs: [string, string][] = [
  ['fg', 'bg'],
  ['fg', 'surface'],
  ['fg', 'surface-muted'],
  ['fg-muted', 'bg'],
  ['fg-muted', 'surface'],
  ['fg', 'field'],
  ['fg-muted', 'field'],
  ['danger', 'field'],
  ['primary-fg', 'primary'],
  ['danger-fg', 'danger'],
  ['success', 'surface'],
  ['warning', 'surface'],
  ['danger', 'surface'],
  ['success', 'bg'],
  ['warning', 'bg'],
  ['danger', 'bg'],
  ['fg', 'tint-sky'],
  ['fg', 'tint-mint'],
  ['fg', 'tint-peach'],
  ['fg', 'tint-lilac'],
  ['fg-muted', 'tint-sky'],
  ['fg-muted', 'tint-mint'],
  ['fg-muted', 'tint-peach'],
  ['fg-muted', 'tint-lilac'],
  ['fg', 'tint-rose'],
  ['fg-muted', 'surface-muted'],
  // List-card status pills (src/core/ui/pill.tsx).
  ['success', 'tint-mint'],
  ['warning', 'tint-peach'],
  ['danger', 'tint-rose'],
];

const themes = {
  light: block("[data-theme='light']"),
  dark: block("[data-theme='dark']"),
  glass: block("[data-theme='glass']"),
  night: block("[data-theme='night']"),
};

describe.each(Object.entries(themes))('%s theme contrast', (_name, tokens) => {
  it.each(pairs)('%s on %s meets WCAG AA (4.5:1)', (text, background) => {
    expect(contrast(tokens[text]!, tokens[background]!)).toBeGreaterThanOrEqual(4.5);
  });

  it('input border and fill stand out from the panel they sit in (3:1, non-text)', () => {
    expect(contrast(tokens['field-border']!, tokens.surface!)).toBeGreaterThanOrEqual(3);
    expect(contrast(tokens['field-border']!, tokens.field!)).toBeGreaterThanOrEqual(3);
    expect(contrast(tokens.field!, tokens.surface!)).toBeGreaterThanOrEqual(1.05);
  });

  it('brand logo ink stands out from what it sits on (3:1, non-text)', () => {
    const plate = tokens['logo-plate']!;
    for (const under of plate === 'transparent' ? [tokens.bg!, tokens.surface!] : [plate]) {
      // The logo's two inks: the green of the name and the navy of "GROUP".
      for (const ink of ['#015f0b', '#003386']) {
        expect(contrast(ink, under)).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('the switcher tile glyph stands out from both ends of its gradient (4.5:1)', () => {
    expect(contrast(tokens['tile-fg']!, tokens['tile-start']!)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tokens['tile-fg']!, tokens['tile-end']!)).toBeGreaterThanOrEqual(4.5);
  });

  it('focus ring is visible against the background (3:1, non-text)', () => {
    expect(contrast(tokens.focus!, tokens.bg!)).toBeGreaterThanOrEqual(3);
  });
});

describe('night theme: panels, tables, sidebar and topbar', () => {
  const night = themes.night;
  const pairs: [string, string][] = [
    ...['panel', 'table-head', 'table-hover'].flatMap((bg): [string, string][] => [
      ['fg', bg],
      ['fg-muted', bg],
      ['success', bg],
      ['warning', bg],
      ['danger', bg],
    ]),
    ['fg', 'sidebar'],
    ['sidebar-icon', 'sidebar'],
    ['fg', 'chrome'],
    ['fg', 'chrome-control'],
    ['primary-fg', 'nav-active'],
    ['primary-fg', 'nav-active-end'],
    ['fg-muted', 'surface-muted'],
  ];

  it.each(pairs)('%s on %s meets WCAG AA (4.5:1)', (text, background) => {
    expect(contrast(night[text]!, night[background]!)).toBeGreaterThanOrEqual(4.5);
  });
});

// The sign-in page re-values the app's tokens inside `.login-scope`.
describe.each([
  ['light', block('.login-scope')],
  ['glass', { ...block('.login-scope'), ...block("[data-theme='glass'] .login-scope") }],
  ['dark', { ...block('.login-scope'), ...block("[data-theme='dark'] .login-scope") }],
  ['night', { ...block('.login-scope'), ...block("[data-theme='night'] .login-scope") }],
])('sign-in page (%s)', (name, scope) => {
  const tokens: Record<string, string> = {
    ...themes[name as keyof typeof themes],
    ...scope,
  };

  it.each([
    ['fg', 'bg'],
    ['fg', 'surface'],
    ['fg', 'surface-muted'],
    ['fg', 'field'],
    ['fg-muted', 'bg'],
    ['fg-muted', 'login-bg-start'],
    ['fg-muted', 'login-desk'],
    ['fg-muted', 'surface'],
    ['fg-muted', 'field'],
    ['accent-text', 'bg'],
    ['accent-text', 'login-bg-start'],
    ['danger', 'surface'],
    ['primary-fg', 'primary'],
    ['primary-fg', 'login-primary-end'],
  ])('%s on %s meets WCAG AA (4.5:1)', (text, background) => {
    expect(contrast(tokens[text]!, tokens[background]!)).toBeGreaterThanOrEqual(4.5);
  });

  it('field border and focus ring are visible (3:1, non-text)', () => {
    expect(contrast(tokens['field-border']!, tokens.surface!)).toBeGreaterThanOrEqual(3);
    expect(contrast(tokens['field-border']!, tokens.field!)).toBeGreaterThanOrEqual(3);
    expect(contrast(tokens.focus!, tokens.surface!)).toBeGreaterThanOrEqual(3);
  });
});

describe('glass theme: actions, active menu and sidebar', () => {
  const pairs: [string, string][] = [
    ['primary-fg', 'action-top'],
    ['primary-fg', 'action-end'],
    ['primary-fg', 'action-hover'],
    ['primary-fg', 'nav-active'],
    // The label ends before this stop; past it the bar only gets lighter (glass.css).
    ['primary-fg', 'nav-active-mid'],
    ['fg', 'sidebar'],
    ['fg', 'sidebar-end'],
    ['fg-muted', 'sidebar'],
    ['fg-muted', 'sidebar-end'],
    ['fg-muted', 'surface-muted'],
  ];

  it.each(pairs)('%s on %s meets WCAG AA (4.5:1)', (text, background) => {
    expect(contrast(themes.glass[text]!, themes.glass[background]!)).toBeGreaterThanOrEqual(4.5);
  });

  it('every rule of glass.css is scoped to the theme, so the others cannot change', () => {
    const rules = readFileSync(resolve(process.cwd(), 'src/core/theme/glass.css'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/url\("[^"]*"\)/g, '');
    const selectors = [...rules.matchAll(/(?:^|[{}])\s*([^{}@;]+?)\s*\{/g)].map((m) => m[1]!);
    expect(selectors.length).toBeGreaterThan(40);
    for (const selector of selectors) expect(selector).toMatch(/^(html)?\[data-theme='glass'\]/);
  });
});

describe('themes do not follow the OS', () => {
  it('no dark-OS rule reaches a theme that can be chosen', () => {
    // Glass is light: dark icon discs leaked into it on a dark OS through a :root:not() rule.
    const queries = css.split('@media (prefers-color-scheme: dark)').slice(1);
    expect(queries.length).toBeGreaterThan(0);
    for (const query of queries)
      expect(/^\s*\{\s*([^{]+?)\s*\{/.exec(query)?.[1]).toMatch(/^\[data-theme='system'\]/);
  });
});

describe('system theme', () => {
  it('uses exactly the dark tokens when the OS prefers dark', () => {
    const mediaStart = css.indexOf('@media (prefers-color-scheme: dark)');
    const system = block("[data-theme='system']");
    expect(mediaStart).toBeGreaterThan(-1);
    expect(system).toEqual(themes.dark);
  });
});

/*
 * The printed sheet (`.doc-scope`): one set of values in both themes, because paper is white
 * either way. Only pairs that carry text are listed; the --doc-band-* layers
 * are the head's wave, which carries none — except where the printed name overlaps the
 * lime, so --doc-band-fg is checked against both the lime and the cream wash under it.
 */
describe('printable document tokens', () => {
  const doc = block('.doc-scope');
  const pairs: [string, string][] = [
    ['doc-fg', 'doc-paper'],
    ['doc-fg', 'doc-row-alt'],
    ['doc-muted', 'doc-paper'],
    ['doc-muted', 'doc-row-alt'],
    ['doc-accent', 'doc-paper'],
    ['doc-danger', 'doc-paper'],
    ['doc-fg', 'doc-total'],
    ['doc-accent', 'doc-total'],
    ['doc-accent', 'doc-total'],
    ['doc-accent-fg', 'doc-accent'],
    ['doc-band-fg', 'doc-band'],
    ['doc-band-fg', 'doc-band-2'],
    ['doc-band-fg', 'doc-band-wash'],
    ['doc-band-fg', 'doc-paper'],
    ['doc-rule', 'doc-paper'],
  ];

  it.each(pairs)('%s on %s meets WCAG AA (4.5:1)', (text, background) => {
    expect(contrast(doc[text]!, doc[background]!)).toBeGreaterThanOrEqual(4.5);
  });
});
