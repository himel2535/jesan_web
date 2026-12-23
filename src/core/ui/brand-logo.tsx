import Image from 'next/image';
import { cn } from './cn';

/** Pixel size of `public/brand/jesan-group.png` (cropped to the artwork, transparent paper). */
const SOURCE = { width: 640, height: 546 };

/**
 * The platform's logo. Its dark green and navy ink needs light paper, so it sits on the
 * `logo-plate` token: transparent on the light themes, a white tile on the dark one.
 */
export function BrandLogo({
  alt,
  width,
  preload = false,
  className,
}: {
  /** Empty when the name is written right beside it. */
  alt: string;
  /** Rendered width in CSS pixels; the height follows the artwork. */
  width: number;
  /** Only where the logo is the first thing on the page (sign-in). */
  preload?: boolean;
  className?: string;
}) {
  return (
    <Image
      src="/brand/jesan-group.png"
      alt={alt}
      width={width}
      height={Math.round((width * SOURCE.height) / SOURCE.width)}
      preload={preload}
      loading={preload ? undefined : 'eager'}
      // The plate's margin is a shadow, so the artwork itself keeps the edge it is aligned to.
      style={{ boxShadow: `0 0 0 ${Math.round(width / 14)}px var(--logo-plate)` }}
      className={cn('shrink-0 rounded-md bg-logo-plate', className)}
    />
  );
}

/**
 * Head of the sidebar and of the phone drawer: the logo, then the name. The logo starts on the
 * same line as the menu icons below it (their link has the same `px-3`).
 */
export function SidebarBrand({ title, collapsed = false }: { title: string; collapsed?: boolean }) {
  if (collapsed) return <BrandLogo alt={title} width={40} />;
  return (
    <span className="flex min-w-0 items-center gap-3 pl-3">
      <BrandLogo alt="" width={56} />
      <span className="truncate text-base font-semibold text-fg">{title}</span>
    </span>
  );
}
