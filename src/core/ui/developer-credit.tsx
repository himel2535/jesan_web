import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { cn } from './cn';

/** Pixel size of `public/brand/codtox-mark.webp` (the mark cut from the company's own logo). */
const SOURCE = { width: 550, height: 292 };

/** Rendered width of the mark in CSS pixels; the height follows the artwork. */
const MARK_WIDTH = 56;

/**
 * Who built the software: the developer's mark, "Developed by", the company name. A credit, not an
 * action. The mark has white letters, so it keeps its own navy tile and reads the same on every
 * theme. The name is written beside it, hence the empty alt text.
 */
export function DeveloperCredit({ className }: { className?: string }) {
  const t = useTranslations('common');
  return (
    <div className={cn('flex min-w-0 items-center gap-2.5 text-left', className)}>
      <Image
        src="/brand/codtox-mark.webp"
        alt=""
        width={MARK_WIDTH}
        height={Math.round((MARK_WIDTH * SOURCE.height) / SOURCE.width)}
        className="shrink-0 rounded-md"
      />
      <p className="min-w-0 leading-tight">
        <span className="block truncate text-[11px] text-fg-muted">{t('developedBy')}</span>{' '}
        <span className="block truncate text-sm font-semibold text-fg">{t('developerName')}</span>
      </p>
    </div>
  );
}
