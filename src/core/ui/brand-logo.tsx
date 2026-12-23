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
 * Pixels asked of the image server: enough for the glass theme's 36px logo. It is drawn at the menu
 * icons' size (`w-5`, as `size-5` in nav-links.tsx), one more icon in that column, in the others.
 */
const LOGO_WIDTH = 40;

/**
 * Head of the sidebar and of the phone drawer: the logo, then the name, laid out like a menu link
 * (same height, `px-3` and `gap-3`), so logo and name line up with the icons and labels below.
 */
export function SidebarBrand({
  title,
  tagline,
  collapsed = false,
}: {
  title: string;
  /** Second line under the name; only the glass theme shows it. */
  tagline?: string;
  collapsed?: boolean;
}) {
  return (
    <span className={cn('flex min-h-10 min-w-0 items-center gap-3', !collapsed && 'pl-3')}>
      <BrandLogo alt={collapsed ? title : ''} width={LOGO_WIDTH} className="app-logo h-auto w-5" />
      {collapsed ? null : (
        <span className="min-w-0">
          <span className="app-brand block truncate text-base font-semibold text-fg">{title}</span>
          <span className="app-tagline hidden truncate text-[11px] text-fg-muted">{tagline}</span>
        </span>
      )}
    </span>
  );
}
