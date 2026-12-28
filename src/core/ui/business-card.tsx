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
 * Vertical focal point for each `bgSrc`, picked by hand so the zoomed-in crop lands on the asset's
 * most visually distinct detail instead of the plain sky/wall that the default center crop hits.
 */
const BG_FOCAL_POSITION: Record<string, string> = {
  '/images/business-cards/jesan-enterprise-cement-bg.webp': 'right 80%',
};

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
  const prefetch = () => router.prefetch(href);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();

  if (bgSrc) {
    return (
      <Link
        href={href}
        prefetch={false}
        onMouseEnter={prefetch}
        onFocus={prefetch}
        className={cn(
          'group relative flex min-h-32 flex-col justify-between gap-2 overflow-hidden rounded-card border-l-4 p-2.5 text-card-photo-fg shadow-sm transition-shadow hover:shadow-card',
          DASH_HUE_CLASSES[hue].border,
        )}
      >
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-0 origin-right scale-[1.7] transition-transform duration-500 ease-out group-hover:scale-[1.74] motion-reduce:transition-none">
            <Image
              src={bgSrc}
              alt=""
              aria-hidden
              fill
              sizes="(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw"
              className="object-cover saturate-150 contrast-110"
              style={{ objectPosition: BG_FOCAL_POSITION[bgSrc] ?? 'right' }}
              priority
            />
          </div>
        </div>
        <div className="relative z-10 flex items-start gap-1.5">
          <span
            className={cn(
              'inline-flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg',
              logoSrc ? 'bg-white/80 backdrop-blur-sm' : DASH_HUE_CLASSES[hue].iconBg,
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
            <h2 className="truncate text-lg leading-snug font-semibold drop-shadow-[0_1px_2px_rgba(255,255,255,0.9)]">
              {heading}
            </h2>
            <p className="text-sm text-card-photo-fg-muted drop-shadow-[0_1px_2px_rgba(255,255,255,0.9)]">
              {typeLabel}
            </p>
            <p className="mt-1 line-clamp-2 text-sm leading-snug font-medium drop-shadow-[0_1px_2px_rgba(255,255,255,0.9)]">
              {name}
            </p>
          </div>
        </div>
        <div className="relative z-10 flex items-center justify-between gap-2 text-sm">
          <span className="text-card-photo-fg-muted drop-shadow-[0_1px_2px_rgba(255,255,255,0.9)]">
            {roleText}
          </span>
          <span
            aria-hidden
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-white/70 text-card-photo-fg backdrop-blur-sm transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
          >
            <ArrowRight className="size-4" />
          </span>
        </div>
      </Link>
    );
  }

  return (
    <Link
      href={href}
      prefetch={false}
      onMouseEnter={prefetch}
      onFocus={prefetch}
      className={cn(
        'group flex min-h-32 flex-col justify-between gap-2 rounded-card border-l-4 glass p-2.5 text-fg transition-shadow hover:shadow-card',
        DASH_HUE_CLASSES[hue].border,
      )}
    >
      <div className="flex items-start gap-1.5">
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
