'use client';

import { useState } from 'react';
import { cn } from './cn';

const sizes = {
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-20 text-2xl',
  xl: 'size-[120px] text-4xl',
} as const;

const gradients = [
  'from-blue-500 to-indigo-600',
  'from-emerald-500 to-teal-600',
  'from-violet-500 to-purple-600',
  'from-rose-500 to-pink-600',
  'from-amber-500 to-orange-600',
  'from-cyan-500 to-blue-600',
] as const;

function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function firstGrapheme(name: string): string {
  const [first] = new Intl.Segmenter().segment(name.trim());
  return first?.segment.toUpperCase() ?? '';
}

export interface AvatarProps {
  src?: string | null;
  name: string;
  size?: keyof typeof sizes;
  className?: string;
}

function InitialsFallback({
  name,
  gradient,
  sizeClass,
  className,
}: {
  name: string;
  gradient: string;
  sizeClass: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-semibold text-white',
        gradient,
        sizeClass,
        className,
      )}
    >
      {firstGrapheme(name)}
    </span>
  );
}

export function Avatar({ src, name, size = 'md', className }: AvatarProps) {
  const sizeClass = sizes[size];
  const gradient = gradients[hashCode(name) % gradients.length]!;
  const [imgError, setImgError] = useState(false);

  if (src && !imgError) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- avatar URL is from our API, varies per user
      <img
        src={src}
        alt={name}
        onError={() => setImgError(true)}
        className={cn(
          'shrink-0 rounded-full object-cover ring-2 ring-border/50',
          sizeClass,
          className,
        )}
      />
    );
  }

  return (
    <InitialsFallback name={name} gradient={gradient} sizeClass={sizeClass} className={className} />
  );
}
