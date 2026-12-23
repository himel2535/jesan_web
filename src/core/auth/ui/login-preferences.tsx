'use client';

import { Check, ChevronDown, Globe, Moon, Sun, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { locales } from '@/core/i18n/config';
import { themes, type Theme } from '@/core/theme/config';
import { Dropdown } from '@/core/ui/dropdown';
import { useLocaleChoice } from '@/core/ui/locale-switcher';
import { themeIcons, useThemeChoice } from '@/core/ui/theme-toggle';

const pill = 'min-h-11 rounded-full! border border-border bg-surface shadow-card';

function Option({
  label,
  lang,
  icon: Icon,
  active,
  onClick,
}: {
  label: string;
  lang?: string;
  icon?: LucideIcon;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      lang={lang}
      aria-pressed={active}
      onClick={onClick}
      className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-sm font-medium text-fg hover:bg-surface-muted"
    >
      {Icon ? <Icon aria-hidden className="size-4 shrink-0" /> : null}
      <span className="flex-1">{label}</span>
      {active ? <Check aria-hidden className="size-4 shrink-0 text-accent-text" /> : null}
    </button>
  );
}

/** Language and theme on the sign-in page: two small round menus with the same choices as the app. */
export function LoginPreferences({ initialTheme }: { initialTheme: Theme }) {
  const tl = useTranslations('locale');
  const tt = useTranslations('theme');
  const locale = useLocaleChoice();
  const { theme, choose } = useThemeChoice(initialTheme);
  const ThemeIcon = theme === 'dark' || theme === 'night' ? Sun : Moon;

  return (
    <div className="flex items-center gap-3">
      <Dropdown
        label={`${tl('label')}: ${tl(locale.current)}`}
        triggerClassName={`${pill} px-4 text-sm font-medium`}
        panelClassName="w-44"
        trigger={
          <>
            <Globe aria-hidden className="size-5" />
            {tl(locale.current)}
            <ChevronDown aria-hidden className="size-4" />
          </>
        }
      >
        {(close) =>
          locales.map((value) => (
            <Option
              key={value}
              label={tl(value)}
              lang={value}
              active={value === locale.current}
              onClick={() => {
                locale.choose(value);
                close();
              }}
            />
          ))
        }
      </Dropdown>
      <span aria-hidden className="h-5 w-px bg-field-border opacity-50" />
      <Dropdown
        label={`${tt('label')}: ${tt(theme)}`}
        triggerClassName={`${pill} w-11 justify-center`}
        panelClassName="w-60"
        trigger={<ThemeIcon aria-hidden className="size-5" />}
      >
        {(close) =>
          themes.map((value) => (
            <Option
              key={value}
              label={tt(value)}
              icon={themeIcons[value]}
              active={value === theme}
              onClick={() => {
                choose(value);
                close();
              }}
            />
          ))
        }
      </Dropdown>
    </div>
  );
}
