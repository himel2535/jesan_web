'use client';

import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { NavItem } from '@/core/navigation/types';
import { SidebarBrand } from './brand-logo';
import { cn } from './cn';
import { DeveloperCredit } from './developer-credit';
import { NavLinks } from './nav-links';

export interface SidebarProps {
  title: string;
  items: NavItem[];
  collapsed: boolean;
  onToggle: () => void;
}

/** Desktop sidebar (md and up). On phones the same links live in <MobileDrawer>. */
export function Sidebar({ title, items, collapsed, onToggle }: SidebarProps) {
  const t = useTranslations();

  return (
    <aside
      className={cn(
        'app-sidebar sticky top-0 hidden h-dvh shrink-0 flex-col gap-4 rounded-none border-y-0 border-l-0 glass p-3 md:flex',
        'print:hidden',
        collapsed ? 'w-16' : 'w-64',
      )}
    >
      <div className={cn('flex items-center gap-2', collapsed ? 'flex-col' : 'justify-between')}>
        <SidebarBrand title={title} tagline={t('shell.tagline')} collapsed={collapsed} />
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? t('shell.expandSidebar') : t('shell.collapseSidebar')}
          aria-expanded={!collapsed}
          className="inline-flex size-10 items-center justify-center rounded-lg text-fg hover:bg-surface-muted"
        >
          {collapsed ? (
            <PanelLeftOpen aria-hidden className="size-5" />
          ) : (
            <PanelLeftClose aria-hidden className="size-5" />
          )}
        </button>
      </div>
      {/* The menu scrolls inside itself on short screens, without a scrollbar (owner's choice). */}
      <nav
        aria-label={t('nav.label')}
        className="min-h-0 flex-1 [scrollbar-width:none] overflow-y-auto [&::-webkit-scrollbar]:hidden"
      >
        <NavLinks items={items} collapsed={collapsed} />
      </nav>
      <DeveloperCredit
        markOnly={collapsed}
        className={cn('border-t border-border pt-2.5', collapsed ? 'justify-center' : 'pl-3')}
      />
    </aside>
  );
}
