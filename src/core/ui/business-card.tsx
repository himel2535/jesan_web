'use client';

import { ArrowRight, Building2, User } from 'lucide-react';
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
  /** Already translated, e.g. "Your role: Manager" (translated on the server). */
  roleText: string;
  /** Cycled by position, not tied to any one business (DASH_HUES has no "per business" meaning). */
  hue: DashHue;
  /** Set only for the few businesses with a real logo file on disk (see `business-logo.ts`). */
  logoSrc?: string;
  /** Background image path for the card (see `business-logo.ts`). */
  bgSrc?: string;
}

/**
 * Vertical focal point for each `bgSrc`, picked by hand so the crop lands on the asset's most
 * visually distinct detail instead of the plain sky/wall that the default center crop hits.
 */
const BG_FOCAL_POSITION: Record<string, string> = {
  '/images/business-cards/jesan-enterprise-cement-bg.webp': 'right 78%',
};

/**
 * One business on the Enterprise Dashboard. The whole card is one link (one Tab stop); its text
 * (heading, type, name, role) is the link's accessible name. `bgSrc`, when given, shows as a faint
 * accent confined to the card's right edge, behind a gradient that fades it back into the card's
 * own tinted background — never behind the text, which always sits on the plain `--dash-*` tokens
 * (contrast-tested in dash-contrast.test.ts), not on the photo.
 */
export function BusinessCard({
  href,
  heading,
  name,
  typeLabel,
  roleText,
  hue,
  logoSrc,
  bgSrc,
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
  const hueClasses = DASH_HUE_CLASSES[hue];

  return (
    <Link
      href={href}
      prefetch={false}
      onMouseEnter={prefetch}
      onFocus={prefetch}
      className={cn(
        'group relative flex min-h-[232px] flex-col overflow-hidden rounded-card border p-5 shadow-sm transition-shadow duration-300 hover:shadow-[var(--dash-shadow)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]',
        hueClasses.cardBg,
      )}
    >
      {bgSrc ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 w-[44%] overflow-hidden rounded-r-card"
        >
          <Image
            src={bgSrc}
            alt=""
            fill
            sizes="(min-width: 1280px) 20vw, (min-width: 640px) 30vw, 45vw"
            style={{ objectPosition: BG_FOCAL_POSITION[bgSrc] ?? 'right center' }}
            className="object-cover opacity-20 transition-transform duration-500 ease-out group-hover:scale-105 motion-reduce:transition-none"
          />
          <div className={cn('absolute inset-0', hueClasses.fadeGradient)} />
        </div>
      ) : null}

      <div className="relative z-10 flex items-start gap-3">
        <span
          className={cn(
            'inline-flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl',
            logoSrc ? 'bg-white/85' : hueClasses.iconBg,
          )}
        >
          {logoSrc ? (
            <Image
              src={logoSrc}
              alt=""
              aria-hidden
              width={56}
              height={56}
              className="size-full object-contain p-1.5"
            />
          ) : (
            <span aria-hidden className="text-base font-bold">
              {initials}
            </span>
          )}
        </span>
        <div className="min-w-0 pt-0.5">
          <h2 className="line-clamp-2 text-xl leading-snug font-bold text-[var(--dash-fg)]">
            {heading}
          </h2>
          <span className="mt-1.5 inline-block rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface)] px-2.5 py-0.5 text-xs font-medium text-[var(--dash-fg-muted)]">
            {typeLabel}
          </span>
        </div>
      </div>

      <div className="relative z-10 mt-3 flex items-start gap-1.5 text-sm text-[var(--dash-fg-muted)]">
        <Building2 aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span className="line-clamp-2 leading-snug font-medium">{name}</span>
      </div>

      <div className="relative z-10 mt-auto flex items-center justify-between gap-2 border-t border-[var(--dash-border)] pt-3">
        <span className="flex min-w-0 items-center gap-1.5 text-sm text-[var(--dash-fg-muted)]">
          <User aria-hidden className="size-4 shrink-0" />
          <span className="truncate">{roleText}</span>
        </span>
        <span
          aria-hidden
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-fg)] transition-transform duration-300 group-hover:translate-x-0.5 motion-reduce:transition-none"
        >
          <ArrowRight className="size-4" />
        </span>
      </div>
    </Link>
  );
}
