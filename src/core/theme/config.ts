export const themes = ['light', 'dark', 'glass', 'night'] as const;
export type Theme = (typeof themes)[number];

export const THEME_COOKIE = 'theme';
// "glass" is the Aurora Glass theme (light-based, frosted surfaces over a soft mesh): the default
// look of the app. "night" is Midnight Royal Blue (deep navy, night.css). An old "system" cookie is no longer a theme, so resolveTheme falls back here.
export const defaultTheme: Theme = 'glass';

export function resolveTheme(value?: string | null): Theme {
  return (themes as readonly string[]).includes(value ?? '') ? (value as Theme) : defaultTheme;
}

export const SIDEBAR_COOKIE = 'sidebar';
export type SidebarState = 'expanded' | 'collapsed';
