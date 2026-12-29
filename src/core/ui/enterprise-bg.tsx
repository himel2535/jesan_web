import Image from 'next/image';

/**
 * Decoration behind the All Businesses page (owner's reference, 2026-12-29), lowest first: a large
 * soft curve on the left, dot patterns, the back bottom wave, the city skyline (the owner's
 * illustration, multiplied into the page so its white ground disappears), then the foreground
 * waves with a highlight swoosh. Colours are the `--biz-wave-*` / `--biz-sky-*` tokens, so each
 * theme repaints it. Nothing here takes pointer events.
 */
function Dots({ cols, rows, className }: { cols: number; rows: number; className: string }) {
  return (
    <svg aria-hidden viewBox={`0 0 ${cols * 18} ${rows * 18}`} className={className}>
      {Array.from({ length: cols * rows }, (_, i) => (
        <circle
          key={i}
          cx={9 + (i % cols) * 18}
          cy={9 + Math.floor(i / cols) * 18}
          r="2.4"
          className="fill-[var(--biz-wave-deep)]"
        />
      ))}
    </svg>
  );
}

export function EnterpriseBg() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute -inset-2 z-0 overflow-hidden md:-inset-3"
    >
      <svg
        viewBox="0 0 800 700"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 h-[78%] w-[62%]"
      >
        <path
          d="M0 140C120 260 300 360 520 420C640 452 740 470 800 520V700H0Z"
          className="fill-[var(--biz-wave-pale)]"
          opacity="0.55"
        />
        <path
          d="M0 300C140 400 300 470 470 520C600 558 700 600 760 700H0Z"
          className="fill-[var(--biz-wave-pale)]"
          opacity="0.7"
        />
        <path
          d="M0 138C122 258 302 358 522 418C642 450 742 468 802 518"
          fill="none"
          className="stroke-[var(--biz-wave-line)]"
          strokeOpacity="0.9"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      <Dots cols={5} rows={4} className="absolute top-[44%] left-6 w-[90px] opacity-30" />
      <Dots cols={6} rows={3} className="absolute bottom-[14%] left-[30%] w-[108px] opacity-25" />
      <Dots cols={4} rows={3} className="absolute top-[6%] right-[4%] w-[72px] opacity-20" />

      <svg
        viewBox="0 0 1440 360"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 h-[300px] w-full"
      >
        <path
          d="M0 360V300C260 262 520 300 800 262C1060 226 1240 150 1440 96V360Z"
          className="fill-[var(--biz-wave-pale)]"
          opacity="0.9"
        />
      </svg>

      <div className="absolute right-0 bottom-[34px] h-[46%] max-h-[420px] min-h-[220px] w-[46%] max-w-[700px] [mask-image:linear-gradient(to_top,black_55%,transparent_100%),linear-gradient(to_right,transparent_0%,black_22%)] [mask-composite:intersect]">
        <Image
          src="/images/enterprise/city-skyline.webp"
          alt=""
          fill
          sizes="(min-width: 768px) 46vw, 90vw"
          className="object-contain object-right-bottom opacity-[var(--biz-sky-opacity)] [mix-blend-mode:var(--biz-sky-blend)] [filter:var(--biz-sky-filter)]"
        />
      </div>

      <svg
        viewBox="0 0 1440 360"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 h-[300px] w-full"
      >
        <path
          d="M380 360C700 342 1000 290 1220 220C1310 192 1380 176 1440 170V214C1360 226 1290 248 1210 276C990 340 720 360 520 360Z"
          className="fill-[var(--biz-wave-line)]"
          opacity="0.85"
        />
        <path
          d="M0 360V338C300 320 560 344 860 318C1100 297 1280 246 1440 214V360Z"
          className="fill-[var(--biz-wave-mid)]"
          opacity="0.6"
        />
        <path
          d="M560 360C860 352 1120 316 1300 270C1360 255 1410 246 1440 242V360Z"
          className="fill-[var(--biz-wave-deep)]"
          opacity="0.45"
        />
        <path
          d="M980 360C1160 354 1300 332 1440 300V360Z"
          className="fill-[var(--biz-wave-deep)]"
          opacity="0.55"
        />
        <path
          d="M360 360C690 340 990 290 1210 220C1300 192 1374 176 1440 168"
          fill="none"
          className="stroke-[var(--biz-wave-line)]"
          strokeWidth="2.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}
