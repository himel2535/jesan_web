import { can } from '@/core/auth/permissions';
import type { ModuleSettingsSection } from '@/core/module-system/types';

/**
 * What a user may see in Settings (UI only; the API enforces every call):
 * - Settings at all: `settings.view`, OR any module settings tab the user may open
 *   (e.g. Opening Balance, which has its own `opening.balance.*` permissions).
 * - Users: `users.view` (list); `users.manage` adds the buttons.
 * - Roles & permissions: `roles.manage` only — deliberately not shown read-only to others
 *   (owner decision; DECISIONS.md).
 * - Letterhead: `settings.manage` only — it changes what every customer sees on paper.
 */
export function settingsSections(permissions: readonly string[]) {
  return {
    any: can(permissions, 'settings.view'),
    users: can(permissions, 'users.view'),
    roles: can(permissions, 'roles.manage'),
    letterhead: can(permissions, 'settings.manage'),
  };
}

/** A module's own settings tabs, filtered to the ones this user may open. */
export function moduleSettingsTabs(
  sections: readonly ModuleSettingsSection[] | undefined,
  permissions: readonly string[],
): readonly ModuleSettingsSection[] {
  return (sections ?? []).filter((section) => can(permissions, section.permission));
}

export const settingsPath = (slug: string, section?: string) =>
  `/b/${encodeURIComponent(slug)}/settings${section ? `/${section}` : ''}`;
