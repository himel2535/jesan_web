import { describe, expect, it } from 'vitest';
import { moduleSettingsTabs, settingsSections } from './access';

describe('settingsSections', () => {
  it('needs settings.view, independent of module tabs', () => {
    expect(settingsSections(['settings.view']).any).toBe(true);
    expect(settingsSections([]).any).toBe(false);
  });
});

describe('moduleSettingsTabs', () => {
  const sections = [
    { key: 'a', path: 'a', permission: 'perm.a', labelKey: 'x.a' },
    { key: 'b', path: 'b', labelKey: 'x.b' },
  ];

  it('keeps only tabs whose permission the user has', () => {
    expect(moduleSettingsTabs(sections, ['perm.a'])).toHaveLength(2);
    expect(moduleSettingsTabs(sections, [])).toEqual([sections[1]]);
  });

  it('is empty for an undefined section list', () => {
    expect(moduleSettingsTabs(undefined, ['perm.a'])).toEqual([]);
  });
});
