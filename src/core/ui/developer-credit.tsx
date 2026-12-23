import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { cn } from './cn';

/** Pixel size of `public/brand/codetox-mark.webp` (the mark cut from the company's own logo). */
const SOURCE = { width: 403, height: 340 };

/** Rendered width of the mark in CSS pixels; the height follows the artwork. */
const MARK_WIDTH = 34;

/**
 * Who built the software: the developer's mark, "Developed by", the company name. A credit, not an
 * action. The mark's blue needs light paper, so like the platform's logo it sits on `logo-plate`:
 * transparent on the light themes, a white tile on the dark ones.
 */
export function DeveloperCredit({
  markOnly = false,
  className,
}: {
  /** Just the mark, for the collapsed sidebar; the words move to its alt text. */
  markOnly?: boolean;
  className?: string;
}) {
  const t = useTranslations('common');
  return (
    <div className={cn('flex min-w-0 items-center gap-2.5 text-left', className)}>
      <Image
        src="/brand/codetox-mark.webp"
        alt={markOnly ? `${t('developedBy')} ${t('developerName')}` : ''}
        width={MARK_WIDTH}
        height={Math.round((MARK_WIDTH * SOURCE.height) / SOURCE.width)}
        // The plate's margin is a shadow, so it takes no room beside the words.
        className="shrink-0 rounded-sm bg-logo-plate shadow-[0_0_0_3px_var(--logo-plate)]"
      />
      {markOnly ? null : (
        <p className="min-w-0 leading-tight">
          <span className="block truncate text-[11px] text-fg-muted">{t('developedBy')}</span>{' '}
          <span className="block truncate text-sm font-semibold text-fg">{t('developerName')}</span>
        </p>
      )}
    </div>
  );
}
