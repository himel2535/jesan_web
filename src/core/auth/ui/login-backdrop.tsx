import Image from 'next/image';

/** The sign-in page's scenery: soft blue waves, and on wide screens the desk with the laptop. */
export function LoginBackdrop() {
  return (
    <>
      <svg
        aria-hidden
        className="login-waves"
        viewBox="0 0 1672 941"
        preserveAspectRatio="none"
        fill="currentColor"
      >
        <path opacity=".22" d="M0 0H205C165 95 95 165 0 191Z" />
        <path opacity=".55" d="M0 191C95 165 165 95 205 0H330C300 120 190 235 0 286Z" />
        <path
          opacity=".16"
          d="M1672 90C1575 135 1515 235 1515 345C1515 440 1555 520 1610 570L1672 610Z"
        />
        {/* Fades out towards the card, so no edge shows through its glass. */}
        <defs>
          <linearGradient id="login-wave-fade">
            <stop offset="0" stopColor="currentColor" stopOpacity="0" />
            <stop offset=".45" stopColor="currentColor" stopOpacity=".6" />
          </linearGradient>
        </defs>
        <path
          fill="url(#login-wave-fade)"
          d="M1380 592C1540 570 1590 465 1672 418V590C1610 640 1560 715 1380 717Z"
        />
      </svg>
      <div aria-hidden className="login-stage">
        <div className="login-ring" />
        <div className="login-desk" />
        {/* Lazy on purpose: phones hide the stage, and then never download the picture. */}
        <Image
          src="/brand/login-scene.webp"
          alt=""
          width={1560}
          height={720}
          sizes="(min-width: 64rem) 47vw, 1px"
        />
      </div>
    </>
  );
}
