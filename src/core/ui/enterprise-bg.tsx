export function EnterpriseBg() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Bottom-right city skyline silhouette */}
      <svg
        viewBox="0 0 1200 350"
        fill="none"
        className="absolute -right-5 -bottom-2 w-[75%] max-w-[950px] opacity-[0.15]"
        preserveAspectRatio="xMaxYMax meet"
      >
        <g fill="var(--dash-blue-accent)">
          {/* Tallest tower with antenna */}
          <rect x="880" y="30" width="45" height="320" rx="3" />
          <rect x="895" y="8" width="15" height="22" rx="7" />
          <rect x="900" y="0" width="5" height="8" />
          {/* Windows */}
          <rect x="888" y="50" width="10" height="14" rx="1" opacity="0.4" />
          <rect x="903" y="50" width="10" height="14" rx="1" opacity="0.4" />
          <rect x="888" y="74" width="10" height="14" rx="1" opacity="0.4" />
          <rect x="903" y="74" width="10" height="14" rx="1" opacity="0.4" />
          <rect x="888" y="98" width="10" height="14" rx="1" opacity="0.4" />
          <rect x="903" y="98" width="10" height="14" rx="1" opacity="0.4" />
          <rect x="888" y="122" width="10" height="14" rx="1" opacity="0.4" />
          <rect x="903" y="122" width="10" height="14" rx="1" opacity="0.4" />

          {/* Wide office building */}
          <rect x="790" y="110" width="80" height="240" rx="3" />
          <rect x="798" y="122" width="12" height="16" rx="1" opacity="0.4" />
          <rect x="816" y="122" width="12" height="16" rx="1" opacity="0.4" />
          <rect x="834" y="122" width="12" height="16" rx="1" opacity="0.4" />
          <rect x="852" y="122" width="12" height="16" rx="1" opacity="0.4" />
          <rect x="798" y="148" width="12" height="16" rx="1" opacity="0.4" />
          <rect x="816" y="148" width="12" height="16" rx="1" opacity="0.4" />
          <rect x="834" y="148" width="12" height="16" rx="1" opacity="0.4" />
          <rect x="852" y="148" width="12" height="16" rx="1" opacity="0.4" />
          <rect x="798" y="174" width="12" height="16" rx="1" opacity="0.4" />
          <rect x="816" y="174" width="12" height="16" rx="1" opacity="0.4" />
          <rect x="834" y="174" width="12" height="16" rx="1" opacity="0.4" />
          <rect x="852" y="174" width="12" height="16" rx="1" opacity="0.4" />

          {/* Stepped building */}
          <rect x="935" y="90" width="55" height="260" rx="3" />
          <rect x="940" y="70" width="45" height="20" rx="2" />
          <rect x="943" y="100" width="9" height="13" rx="1" opacity="0.4" />
          <rect x="957" y="100" width="9" height="13" rx="1" opacity="0.4" />
          <rect x="971" y="100" width="9" height="13" rx="1" opacity="0.4" />
          <rect x="943" y="123" width="9" height="13" rx="1" opacity="0.4" />
          <rect x="957" y="123" width="9" height="13" rx="1" opacity="0.4" />
          <rect x="971" y="123" width="9" height="13" rx="1" opacity="0.4" />

          {/* Far right tower */}
          <rect x="1000" y="140" width="65" height="210" rx="3" />
          <rect x="1008" y="155" width="10" height="15" rx="1" opacity="0.4" />
          <rect x="1024" y="155" width="10" height="15" rx="1" opacity="0.4" />
          <rect x="1040" y="155" width="10" height="15" rx="1" opacity="0.4" />

          {/* Medium building */}
          <rect x="720" y="170" width="60" height="180" rx="3" />
          <rect x="728" y="182" width="10" height="14" rx="1" opacity="0.4" />
          <rect x="743" y="182" width="10" height="14" rx="1" opacity="0.4" />
          <rect x="758" y="182" width="10" height="14" rx="1" opacity="0.4" />

          {/* Shorter buildings */}
          <rect x="660" y="220" width="48" height="130" rx="3" />
          <rect x="610" y="250" width="38" height="100" rx="2" />
          <rect x="1075" y="200" width="50" height="150" rx="3" />

          {/* Small far buildings */}
          <rect x="560" y="270" width="35" height="80" rx="2" />
          <rect x="1135" y="250" width="40" height="100" rx="2" />
        </g>
      </svg>

      {/* Bottom layered waves */}
      <svg
        viewBox="0 0 1440 140"
        fill="none"
        className="absolute bottom-0 left-0 w-full"
        preserveAspectRatio="none"
      >
        <path
          d="M0 140 L0 100 Q180 45 360 78 Q540 110 720 70 Q900 30 1080 58 Q1260 86 1440 55 L1440 140 Z"
          fill="var(--dash-blue-accent)"
          opacity="0.08"
        />
        <path
          d="M0 140 L0 115 Q200 70 400 92 Q600 114 800 80 Q1000 46 1200 75 Q1350 92 1440 70 L1440 140 Z"
          fill="var(--dash-blue-accent)"
          opacity="0.055"
        />
        <path
          d="M0 140 L0 128 Q300 95 600 110 Q900 125 1200 100 Q1350 90 1440 95 L1440 140 Z"
          fill="var(--dash-blue-accent)"
          opacity="0.035"
        />
      </svg>

      {/* Top-left abstract curve */}
      <svg
        viewBox="0 0 300 500"
        fill="none"
        className="absolute -top-10 -left-10 h-[55%] w-auto opacity-[0.08]"
        preserveAspectRatio="xMinYMin meet"
      >
        <path d="M0 0 Q90 110 65 230 Q40 350 110 500 L0 500 Z" fill="var(--dash-blue-accent)" />
        <path
          d="M0 50 Q50 130 35 220 Q20 310 60 420 L0 420 Z"
          fill="var(--dash-blue-accent)"
          opacity="0.5"
        />
      </svg>

      {/* Decorative dot grid — bottom-left */}
      <svg viewBox="0 0 100 100" className="absolute bottom-[20%] left-6 size-20 opacity-[0.08]">
        {Array.from({ length: 25 }, (_, i) => (
          <circle
            key={i}
            cx={10 + (i % 5) * 20}
            cy={10 + Math.floor(i / 5) * 20}
            r="2.5"
            fill="var(--dash-blue-accent)"
          />
        ))}
      </svg>

      {/* Decorative dot grid — top-right (smaller) */}
      <svg viewBox="0 0 60 60" className="absolute top-[15%] right-[8%] size-12 opacity-[0.05]">
        {Array.from({ length: 9 }, (_, i) => (
          <circle
            key={i}
            cx={10 + (i % 3) * 20}
            cy={10 + Math.floor(i / 3) * 20}
            r="2.5"
            fill="var(--dash-blue-accent)"
          />
        ))}
      </svg>
    </div>
  );
}
