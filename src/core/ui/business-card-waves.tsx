import { useId } from 'react';

/**
 * The business card's two decorative wave groups, painted from the card's `--biz-*` variables.
 * Layered like the owner's reference: a wide soft band, a fuller gradient band, a deep accent and
 * a thin white highlight edge on each. Stretched to the card (`preserveAspectRatio="none"`).
 */
function svgId(raw: string) {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '');
}

const SVG_CLASS =
  'pointer-events-none absolute inset-0 size-full transition-transform duration-[250ms] ease-out motion-reduce:transition-none';

export function BusinessCardTopWave() {
  const id = svgId(useId());
  return (
    <svg
      aria-hidden
      viewBox="0 0 400 280"
      preserveAspectRatio="none"
      className={`${SVG_CLASS} group-hover:translate-x-[3px] group-hover:-translate-y-[2px]`}
    >
      <defs>
        <linearGradient id={`${id}-a`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" className="[stop-color:var(--biz-secondary)]" stopOpacity="0.15" />
          <stop offset="1" className="[stop-color:var(--biz-secondary)]" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id={`${id}-b`} x1="0" y1="0" x2="1" y2="0.6">
          <stop offset="0" className="[stop-color:var(--biz-secondary)]" stopOpacity="0.55" />
          <stop offset="1" className="[stop-color:var(--biz-primary)]" stopOpacity="0.85" />
        </linearGradient>
      </defs>
      <path d="M226 0C276 8 314 30 342 58C364 80 384 92 400 96V0Z" fill={`url(#${id}-a)`} />
      <path d="M296 0C328 8 352 22 370 38C384 50 393 57 400 59V0Z" fill={`url(#${id}-b)`} />
      <path
        d="M350 0C367 8 381 17 391 25C396 29 399 31 400 31V0Z"
        className="fill-[var(--biz-primary)]"
        opacity="0.55"
      />
      <path
        d="M222 -1C274 7 313 30 342 58C364 80 384 92 401 97"
        fill="none"
        className="stroke-[var(--biz-wave-line)]"
        strokeOpacity="0.75"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d="M292 -1C326 7 352 22 370 38C384 50 393 57 401 60"
        fill="none"
        className="stroke-[var(--biz-wave-line)]"
        strokeOpacity="0.6"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function BusinessCardBottomWave() {
  const id = svgId(useId());
  return (
    <svg
      aria-hidden
      viewBox="0 0 400 280"
      preserveAspectRatio="none"
      className={`${SVG_CLASS} group-hover:translate-x-[3px]`}
    >
      <defs>
        <linearGradient id={`${id}-a`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" className="[stop-color:var(--biz-secondary)]" stopOpacity="0.1" />
          <stop offset="1" className="[stop-color:var(--biz-secondary)]" stopOpacity="0.5" />
        </linearGradient>
        <linearGradient id={`${id}-b`} x1="0" y1="1" x2="1" y2="0.3">
          <stop offset="0" className="[stop-color:var(--biz-secondary)]" stopOpacity="0.45" />
          <stop offset="1" className="[stop-color:var(--biz-primary)]" stopOpacity="0.85" />
        </linearGradient>
      </defs>
      <path
        d="M150 281C214 270 266 250 306 228C342 208 372 198 401 195V281Z"
        fill={`url(#${id}-a)`}
      />
      <path
        d="M236 281C282 272 318 256 348 238C370 225 388 219 401 217V281Z"
        fill={`url(#${id}-b)`}
      />
      <path
        d="M318 281C344 274 366 262 382 252C392 246 398 244 401 244V281Z"
        className="fill-[var(--biz-primary)]"
        opacity="0.6"
      />
      <path
        d="M146 281C212 269 265 249 305 227C341 207 371 197 401 194"
        fill="none"
        className="stroke-[var(--biz-wave-line)]"
        strokeOpacity="0.8"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d="M232 281C280 271 317 255 347 237C369 224 388 218 401 216"
        fill="none"
        className="stroke-[var(--biz-wave-line)]"
        strokeOpacity="0.55"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
