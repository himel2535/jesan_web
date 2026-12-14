'use client';

import { ArrowRight } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { cn } from './cn';
import { DASH_HUE_CLASSES, type DashHue } from './dash-hues';

export interface BusinessCardProps {
  href: string;
  /**
   * The trading entity operating this business: its own `cardHeading` from the
   * API when it has one, else the app's default brand text.
   */
  heading: string;
  /**
   * The manufacturer/principal this business distributes for (its
   * `principalSupplier`), or the business's own name when it names none.
   */
  name: string;
  typeLabel: string;
  description: string;
  /** Already translated, e.g. "Your role: Manager" (translated on the server). */
  roleText: string;
  /** Cycled by position, not tied to any one business (DASH_HUES has no "per business" meaning). */
  hue: DashHue;
  /** Set only for the few businesses with a real logo file on disk (see `business-logo.ts`). */
  logoSrc?: string;
}

/**
 * One business on the Enterprise Dashboard. The whole card is one link (one Tab stop); its text
 * (heading, type, name, role) is the link's accessible name.
 */
export function BusinessCard({
  href,
  heading,
  name,
  typeLabel,
  description,
  roleText,
  hue,
  logoSrc,
}: BusinessCardProps) {
  const router = useRouter();
  // The business dashboard is light: prefetch only when the user points at or focuses the card.
  const prefetch = () => router.prefetch(href);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();

  return (
    <Link
      href={href}
      prefetch={false}
      onMouseEnter={prefetch}
      onFocus={prefetch}
      className={cn(
        'group flex min-h-44 flex-col justify-between gap-4 rounded-card border-l-4 glass p-5 text-fg transition-shadow hover:shadow-card',
        DASH_HUE_CLASSES[hue].border,
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'inline-flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg',
            logoSrc ? 'bg-surface' : DASH_HUE_CLASSES[hue].iconBg,
          )}
        >
          {logoSrc ? (
            <Image
              src={logoSrc}
              alt=""
              aria-hidden
              width={48}
              height={48}
              className="size-full object-contain p-1"
            />
          ) : (
            <span aria-hidden className="text-sm font-bold">
              {initials}
            </span>
          )}
        </span>
        <div className="min-w-0">
          <h2 className="truncate text-lg leading-snug font-semibold">{heading}</h2>
          <p className="text-sm text-fg-muted">{typeLabel}</p>
          <p className="mt-1 line-clamp-2 text-sm leading-snug font-medium text-fg">{name}</p>
        </div>
      </div>
      <p className="line-clamp-2 text-sm text-fg-muted">{description}</p>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="text-fg-muted">{roleText}</span>
        <span
          aria-hidden
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-border transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
        >
          <ArrowRight className="size-4" />
        </span>
      </div>
    </Link>
  );
}
