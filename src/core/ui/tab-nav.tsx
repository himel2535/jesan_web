'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { cn } from '@/core/ui/cn';

/** Tabs between sections of a page (only those the user may open). */
export function TabNav({
  label,
  items,
  exact = false,
  variant = 'underline',
}: {
  label: string;
  items: { href: string; label: string; exact?: boolean }[];
  /** Match only the exact path (when one tab's path is a prefix of another's). */
  exact?: boolean;
  /** `pill`: a rounded, filled segmented switch (the look of the Balance sheet period toggle),
   * for two or three close alternatives rather than a page's main section tabs. */
  variant?: 'underline' | 'pill';
}) {
  const pathname = usePathname();
  const pillsRef = useRef<HTMLUListElement>(null);
  // Phones: the pills scroll sideways in one line; bring the current one into view (this strip only,
  // never the page).
  useEffect(() => {
    const strip = pillsRef.current;
    const active = strip?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!strip || !active || strip.scrollWidth <= strip.clientWidth) return;
    strip.scrollLeft = active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2;
  }, [pathname]);
  if (items.length < 2) return null;
  const isActive = (item: { href: string; exact?: boolean }) => {
    const exactOnly = item.exact ?? exact;
    return pathname === item.href || (!exactOnly && pathname.startsWith(`${item.href}/`));
  };
  if (variant === 'pill') {
    return (
      <nav aria-label={label} className="mb-3">
        <ul
          ref={pillsRef}
          role="group"
          className="relative inline-flex max-w-full [scrollbar-width:none] gap-1 overflow-x-auto rounded-full border border-border bg-surface p-1"
        >
          {items.map((item) => {
            const active = isActive(item);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  prefetch={false}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'inline-flex min-h-10 items-center rounded-full px-4 text-sm font-medium whitespace-nowrap sm:px-5',
                    active ? 'bg-primary text-primary-fg' : 'text-fg-muted hover:text-fg',
                  )}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    );
  }
  return (
    <nav aria-label={label} className="mb-3 border-b border-border">
      <ul className="relative -mb-px flex gap-1 overflow-x-auto">
        {items.map((item) => {
          const active = isActive(item);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                prefetch={false}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-11 items-center border-b-2 px-4 text-sm font-medium whitespace-nowrap',
                  active ? 'border-fg text-fg' : 'border-transparent text-fg-muted hover:text-fg',
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
