'use client';

import { ArrowRight, Building2, User } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BottomWave, TopWave } from './business-card-waves';
import { cn } from './cn';
import { DASH_HUE_CLASSES, type DashHue } from './dash-hues';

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

const BG_FOCAL_POSITION: Record<string, string> = {
  '/images/business-cards/jesan-enterprise-cement-bg.webp': 'right 78%',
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
  const hueClasses = DASH_HUE_CLASSES[hue];

  return (
    <Link
      href={href}
      prefetch={false}
      onMouseEnter={prefetch}
      onFocus={prefetch}
      className={cn(
        'group relative flex min-h-[280px] flex-col overflow-hidden rounded-[22px] shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]',
        hueClasses.cardBg,
        hueClasses.accentBorder,
      )}
    >
      {/* Layer 2: Top-right decorative wave */}
      <TopWave hue={hue} />

      {/* Layer 3: Background industrial photo — right 48%, sharp */}
      {bgSrc ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 w-[48%] overflow-hidden rounded-r-[22px]"
        >
          <Image
            src={bgSrc}
            alt=""
            fill
            sizes="(min-width: 1280px) 20vw, (min-width: 640px) 30vw, 45vw"
            style={{ objectPosition: BG_FOCAL_POSITION[bgSrc] ?? 'right center' }}
            className="object-cover opacity-[0.35] transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none"
          />
          {/* White gradient mask: sharp left, transparent right */}
          <div className={cn('absolute inset-0', hueClasses.fadeGradient)} />
        </div>
      ) : null}

      {/* Layer 4: Bottom-right decorative wave */}
      <BottomWave hue={hue} />

      {/* Layer 5: Card content — above all decorative layers */}
      <div className="relative z-10 flex flex-1 flex-col p-5 pl-6">
        {/* Top: icon + heading + badge */}
        <div className="flex items-start gap-3.5">
          <span
            className={cn(
              'inline-flex size-[60px] shrink-0 items-center justify-center overflow-hidden rounded-2xl',
              logoSrc ? 'bg-white/85' : hueClasses.iconBg,
            )}
          >
            {logoSrc ? (
              <Image
                src={logoSrc}
                alt=""
                aria-hidden
                width={60}
                height={60}
                className="size-full object-contain p-1.5"
              />
            ) : (
              <span aria-hidden className="text-lg font-bold">
                {initials}
              </span>
            )}
          </span>
          <div className="min-w-0 pt-1">
            <h2 className="line-clamp-2 text-[1.15rem] leading-snug font-bold text-[var(--dash-fg)]">
              {heading}
            </h2>
            <span className="mt-1.5 inline-block rounded-full border border-[var(--dash-border)] bg-[var(--dash-surface)] px-2.5 py-0.5 text-xs font-medium text-[var(--dash-fg-muted)]">
              {typeLabel}
            </span>
          </div>
        </div>

        {/* Middle: company name */}
        <div className="mt-4 flex items-start gap-2 text-sm text-[var(--dash-fg-muted)]">
          <Building2 aria-hidden className="mt-0.5 size-4 shrink-0" />
          <span className="line-clamp-2 leading-snug font-medium">{name}</span>
        </div>

        {/* Bottom: role + arrow — always pinned to bottom */}
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-[var(--dash-border)] pt-3.5">
          <span className="flex min-w-0 items-center gap-2 text-sm text-[var(--dash-fg-muted)]">
            <User aria-hidden className="size-4 shrink-0" />
            <span className="truncate">{roleText}</span>
          </span>
          <span
            aria-hidden
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-[var(--dash-border)] bg-white/80 text-[var(--dash-fg)] transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none"
          >
            <ArrowRight className="size-4" />
          </span>
        </div>
      </div>
    </Link>
  );
}
