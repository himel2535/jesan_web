import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Everything clickable must show the hand cursor. Tailwind v4's Preflight no longer does this
 * for buttons, so one base-layer rule in globals.css does it for the whole app; this test keeps
 * that rule from being dropped by accident. The real rendered check is e2e/cursor.spec.ts.
 */
const css = readFileSync(resolve(process.cwd(), 'src/app/globals.css'), 'utf8');
/** Comments stripped, so a comment above a rule is not read as part of its selector. */
const rules = css.replace(/\/\*[\s\S]*?\*\//g, '');

/** Selectors of every base-layer rule whose body sets `cursor: <value>`. */
function selectorsFor(value: string): string[] {
  const selectors: string[] = [];
  for (const match of rules.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const body = match[2] ?? '';
    if (!new RegExp(`cursor:\\s*${value}\\s*;`).test(body)) continue;
    for (const selector of (match[1] ?? '').split(',')) {
      const trimmed = selector.trim();
      if (trimmed) selectors.push(trimmed);
    }
  }
  return selectors;
}

describe('globals.css cursor rules', () => {
  const pointer = selectorsFor('pointer');
  const notAllowed = selectorsFor('not-allowed');

  it.each([
    'button',
    "[role='button']",
    'summary',
    'select',
    "input[type='checkbox']",
    "input[type='radio']",
    "label:has(> input[type='checkbox'])",
    "label:has(> input[type='radio'])",
  ])('gives %s the hand cursor', (selector) => {
    expect(pointer).toContain(selector);
  });

  it.each([
    'button:disabled',
    'select:disabled',
    "input[type='checkbox']:disabled",
    "input[type='radio']:disabled",
    "[aria-disabled='true']",
    'label:has(> input:disabled)',
  ])('marks %s as not-allowed', (selector) => {
    expect(notAllowed).toContain(selector);
  });

  it('leaves text inputs and textareas with the default I-beam', () => {
    for (const selector of [...pointer, ...notAllowed]) {
      expect(selector).not.toMatch(/^textarea|^input$|input\[type='(text|number|email|tel)'\]/);
    }
  });

  it('sets the disabled rules after the pointer rules so they win', () => {
    const firstPointer = rules.indexOf('cursor: pointer');
    const firstNotAllowed = rules.indexOf('cursor: not-allowed');
    expect(firstPointer).toBeGreaterThan(-1);
    expect(firstNotAllowed).toBeGreaterThan(firstPointer);
  });
});
