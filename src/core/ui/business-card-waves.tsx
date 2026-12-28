import type { DashHue } from './dash-hues';

interface WaveProps {
  hue: DashHue;
}

const ACCENT: Record<DashHue, string> = {
  blue: 'var(--dash-blue-accent)',
  green: 'var(--dash-green-accent)',
  purple: 'var(--dash-purple-accent)',
  orange: 'var(--dash-orange-accent)',
};

export function TopWave({ hue }: WaveProps) {
  const c = ACCENT[hue];
  return (
    <svg
      aria-hidden
      viewBox="0 0 400 280"
      fill="none"
      className="pointer-events-none absolute -top-2 -right-2 h-full w-[60%]"
      preserveAspectRatio="none"
    >
      <path
        d="M120 0 C180 0 230 35 280 80 C330 125 370 105 400 90 L400 0 Z"
        fill={c}
        opacity="0.28"
      />
      <path
        d="M180 0 C220 15 260 55 310 85 C355 115 385 95 400 78 L400 0 Z"
        fill={c}
        opacity="0.18"
      />
      <path
        d="M240 0 C265 22 295 58 340 72 C368 80 392 65 400 55 L400 0 Z"
        fill={c}
        opacity="0.11"
      />
    </svg>
  );
}

export function BottomWave({ hue }: WaveProps) {
  const c = ACCENT[hue];
  return (
    <svg
      aria-hidden
      viewBox="0 0 400 280"
      fill="none"
      className="pointer-events-none absolute -right-2 -bottom-2 h-full w-[60%]"
      preserveAspectRatio="none"
    >
      <path
        d="M160 280 C210 280 260 255 310 225 C355 195 385 210 400 220 L400 280 Z"
        fill={c}
        opacity="0.22"
      />
      <path
        d="M220 280 C260 268 300 240 340 218 C370 200 392 212 400 228 L400 280 Z"
        fill={c}
        opacity="0.14"
      />
      <path
        d="M280 280 C305 268 340 248 365 238 C382 230 396 238 400 248 L400 280 Z"
        fill={c}
        opacity="0.08"
      />
    </svg>
  );
}
