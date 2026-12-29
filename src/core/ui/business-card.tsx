'use client';

import { ArrowRight, Building2, User } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BusinessCardBottomWave, BusinessCardTopWave } from './business-card-waves';
import { cn } from './cn';
import { DASH_HUE_VARS, type DashHue } from './dash-hues';

export interface BusinessCardProps {
  href: string;
  heading: string;
  name: string;
  typeLabel: string;
  roleText: string;
  hue: DashHue;
  logoSrc?: string;
  bgSrc?: string;
}

/** Focal point per photo, so the factory, the rods and the bags stay in the visible right half. */
const BG_FOCAL_POSITION: Record<string, string> = {
  '/images/business-cards/jesan-enterprise-cement-bg.webp': '28% 50%',
  '/images/business-cards/zisan-traders-steel-bg.webp': '40% 50%',
  '/images/business-cards/pr-trade-cement-bg.webp': '78% 50%',
};

/**
 * Business selection card, in layers (lowest first): the card fill, the industrial photo on the
 * right half (sharp, faded into the fill only at its left edge by a mask), the top-right and
 * bottom-right waves, then the content. Every colour comes from the hue's `--biz-*` tokens.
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
        DASH_HUE_VARS[hue],
        'group relative isolate flex h-full min-h-[244px] flex-col overflow-hidden rounded-[22px] border-[1.5px] border-[var(--biz-primary)]/70 bg-[linear-gradient(150deg,color-mix(in_srgb,var(--biz-light)_var(--biz-start-mix),var(--dash-surface))_0%,var(--biz-light)_58%)] shadow-[0_14px_30px_-16px_var(--biz-primary)] transition-[transform,box-shadow,border-color] duration-[250ms] ease-out hover:-translate-y-1 hover:border-[var(--biz-primary)] hover:shadow-[0_20px_38px_-16px_var(--biz-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] motion-reduce:transition-none motion-reduce:hover:translate-y-0',
      )}
    >
      {bgSrc ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 w-[52%] overflow-hidden [mask-image:linear-gradient(to_right,transparent_0%,black_36%)]"
        >
          <Image
            src={bgSrc}
            alt=""
            fill
            sizes="(min-width: 1280px) 16vw, (min-width: 640px) 26vw, 50vw"
            style={{ objectPosition: BG_FOCAL_POSITION[bgSrc] ?? 'center' }}
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04] motion-reduce:transition-none"
          />
          <div className="absolute inset-0 bg-[var(--biz-primary)]/[0.06]" />
        </div>
      ) : null}

      <BusinessCardTopWave />
      <BusinessCardBottomWave />

      <div className="relative z-10 flex flex-1 flex-col px-5 pt-[18px] pb-4">
        <div className="flex max-w-[58%] flex-col items-start">
          <span className="inline-flex size-[52px] shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[var(--biz-primary)] text-[var(--dash-icon-fg)] shadow-[0_8px_18px_-8px_var(--biz-primary)] ring-1 ring-[var(--dash-icon-fg)]/30 ring-inset">
            {logoSrc ? (
              <Image
                src={logoSrc}
                alt=""
                aria-hidden
                width={52}
                height={52}
                className="size-full bg-[var(--dash-surface)] object-contain p-1.5"
              />
            ) : (
              <span aria-hidden className="text-xl font-bold tracking-wide">
                {initials}
              </span>
            )}
          </span>
          <h2 className="mt-2.5 text-[1.25rem] leading-tight font-bold text-[var(--dash-fg)]">
            {heading}
          </h2>
          <span className="mt-1.5 inline-block rounded-full bg-[var(--biz-badge)] px-2.5 py-0.5 text-xs font-semibold text-[var(--biz-ink)]">
            {typeLabel}
          </span>
          <div className="mt-2.5 flex items-start gap-2 text-sm text-[var(--dash-fg)]">
            <Building2 aria-hidden className="mt-0.5 size-4 shrink-0 text-[var(--dash-fg-muted)]" />
            <span className="leading-snug font-semibold">{name}</span>
          </div>
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
          <span className="flex min-w-0 flex-1 items-center gap-2 border-t border-[var(--dash-fg-muted)]/25 pt-2.5 text-sm font-medium text-[var(--dash-fg)]">
            <User aria-hidden className="size-4 shrink-0 text-[var(--dash-fg-muted)]" />
            <span className="truncate">{roleText}</span>
          </span>
          <span
            aria-hidden
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--biz-arrow-bg)] text-[var(--biz-ink)] shadow-[0_6px_14px_-6px_var(--biz-primary)] transition-transform duration-[250ms] ease-out group-hover:translate-x-1 motion-reduce:transition-none"
          >
            <ArrowRight className="size-5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
