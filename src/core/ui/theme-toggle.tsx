'use client';

import { Gem, MoonStar } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { applyTheme } from '@/core/theme/apply';
import { resolveTheme, themes, type Theme } from '@/core/theme/config';
import { cn } from './cn';

export const themeIcons = { glass: Gem, night: MoonStar } as const;

/** The theme shown now, and a way to change it: switches <html data-theme> and remembers it. */
export function useThemeChoice(initialTheme: Theme) {
  const [theme, setTheme] = useState<Theme>(() =>
    typeof document === 'undefined'
      ? initialTheme
      : resolveTheme(document.documentElement.dataset.theme),
  );

  // If the DOM carries a stale value (e.g. an old "light"/"dark" cookie), sync it once.
  useEffect(() => {
    const dom = document.documentElement.dataset.theme;
    if (dom !== theme) applyTheme(theme);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (next: Theme) => {
    setTheme(next);
    applyTheme(next);
  };
  return { theme, choose };
}

/**
 * Glass / Midnight Royal Blue toggle. The server already rendered <html data-theme> from the
 * cookie, so there is no flash on load; here we only switch the attribute and remember the choice.
 */
export function ThemeToggle({ initialTheme }: { initialTheme: Theme }) {
  const t = useTranslations('theme');
  const { theme, choose } = useThemeChoice(initialTheme);

  return (
    <div
      role="group"
      aria-label={t('label')}
      className="flex items-center rounded-lg border border-border p-0.5"
    >
      {themes.map((value) => {
        const Icon = themeIcons[value];
        return (
          <button
            key={value}
            type="button"
            onClick={() => choose(value)}
            aria-pressed={theme === value}
            aria-label={t(value)}
            title={t(value)}
            className={cn(
              'inline-flex size-9 items-center justify-center rounded-md',
              theme === value ? 'bg-primary text-primary-fg' : 'text-fg hover:bg-surface-muted',
            )}
          >
            <Icon aria-hidden className="size-4" />
          </button>
        );
      })}
    </div>
  );
}
