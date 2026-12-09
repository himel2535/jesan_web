'use client';

import { Printer } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useId, type ReactNode } from 'react';
import { Button } from './button';
import { cn } from './cn';

/**
 * An A4 sheet for printing: the toolbar above it is screen-only (`print:hidden`), everything
 * inside the sheet is what comes out of the printer. Colors come from the `.doc-scope` tokens
 * (src/core/theme/tokens.css), which stay light in both themes — paper is white either way.
 *
 * Generic on purpose: no business, module or document wording lives here. The caller fills the
 * sheet with the pieces below (`DocColumns`, `DocSection`, `DocFacts`, `DocTotalBar`,
 * `DocSignatures`) and the labels come from its own namespace.
 */
export interface PrintDocumentProps {
  /** The word in the header: "Invoice", "Money receipt". */
  documentTitle: string;
  /** The record's own number, shown beside the title. A report has none. */
  number?: string;
  /** A line under the title, e.g. the period a report covers. */
  subtitle?: string;
  backHref: string;
  backLabel: string;
  /** A void record still prints, with a stamp across the sheet saying so. */
  voided?: boolean;
  /** The "Thank you" line at the foot; a report leaves it out. */
  closing?: boolean;
  /**
   * A sheet with many columns: A4 landscape on paper (the `wide` named page in globals.css) and
   * as wide on screen, so no column is cut off.
   */
  wide?: boolean;
  children: ReactNode;
}

export function PrintDocument({
  documentTitle,
  number,
  subtitle,
  backHref,
  backLabel,
  voided = false,
  closing = true,
  wide = false,
  children,
}: PrintDocumentProps) {
  const t = useTranslations('print');

  return (
    <div className="doc-scope">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={backHref}
          prefetch={false}
          className="inline-flex min-h-10 items-center rounded-lg px-1 text-sm font-medium text-fg underline"
        >
          {backLabel}
        </Link>
        <Button onClick={() => window.print()}>
          <Printer aria-hidden className="size-4" />
          {t('print')}
        </Button>
      </div>

      <article
        className={cn(
          // Nothing is clipped here: only the header (its wave) hides what runs past it, so a wide
          // table is never cut off at the sheet's edge.
          'relative mx-auto w-full rounded-card bg-doc-paper text-doc-fg shadow-card',
          wide ? 'print-wide max-w-[297mm]' : 'max-w-[210mm]',
          'print:max-w-none print:rounded-none print:shadow-none',
        )}
      >
        <header className="relative isolate overflow-hidden rounded-t-card bg-doc-accent px-8 pt-10 pb-16 text-doc-accent-fg print:rounded-none">
          <svg
            aria-hidden
            viewBox="0 0 800 220"
            preserveAspectRatio="none"
            className="absolute inset-0 -z-10 size-full"
          >
            <path
              d="M0 0h800v34c-150 66-300-18-470 30C230 86 110 84 0 58Z"
              fill="var(--doc-accent-soft)"
              opacity="0.55"
            />
            <path
              d="M0 220h800v-56c-190 70-350-26-520 22-96 27-190 32-280 20Z"
              fill="var(--doc-paper)"
            />
          </svg>
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <h1 className="text-3xl font-extrabold tracking-[0.12em] uppercase">{documentTitle}</h1>
            {number ? (
              <p className="text-sm font-bold">
                {t('numberLabel')} <span className="font-mono">{number}</span>
              </p>
            ) : null}
          </div>
          {subtitle ? <p className="mt-2 text-base font-semibold">{subtitle}</p> : null}
        </header>

        {voided ? (
          <p
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-1/3 -rotate-12 text-center text-6xl font-black tracking-[0.2em] text-doc-danger opacity-20"
          >
            {t('voidStamp')}
          </p>
        ) : null}

        <div className="space-y-6 px-8 pt-2 pb-10">
          {children}
          {closing ? (
            <p className="pt-2 text-right text-2xl font-semibold text-doc-accent">
              {t('thankYou')}
            </p>
          ) : null}
        </div>
      </article>
    </div>
  );
}

/** The two parties at the top of a sheet: who it is for, and who issued it. */
export function DocColumns({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className="flex flex-wrap justify-between gap-6" data-print-keep>
      <div className="min-w-0">{left}</div>
      <div className="min-w-0 sm:text-right">{right}</div>
    </div>
  );
}

export function DocParty({
  label,
  lines,
}: {
  label: string;
  /** Name first, then phone, address and anything else the record carries. */
  lines: readonly (string | null | undefined)[];
}) {
  const shown = lines.filter((line): line is string => Boolean(line));
  return (
    <>
      <p className="text-lg font-bold">{label}</p>
      {shown.map((line, index) => (
        <p key={line} className={cn('text-sm', index === 0 ? 'font-semibold' : 'text-doc-muted')}>
          {line}
        </p>
      ))}
    </>
  );
}

export interface DocFact {
  label: string;
  value: ReactNode;
}

/** "Date: …", "Order: …" — the facts above the table, in label/value pairs. */
export function DocFacts({ items }: { items: readonly DocFact[] }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm sm:grid-cols-[auto_1fr_auto_1fr]">
      {items.map((item) => (
        <div key={item.label} className="contents">
          <dt className="text-doc-muted">{item.label}:</dt>
          <dd className="font-medium">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The filled bar under a table: "Sub total" and its amount. */
export function DocTotalBar({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div
      className="ml-auto flex max-w-sm items-center justify-between gap-6 bg-doc-accent px-4 py-2 text-doc-accent-fg"
      data-print-keep
    >
      <span className="text-sm font-medium">{label}</span>
      <span className="text-sm font-bold tabular-nums">{value}</span>
    </div>
  );
}

/**
 * A titled block of the sheet; the heading names the section for a screen reader too. A short
 * block stays on one printed page; `long` lets a long table run on to the next one.
 */
export function DocSection({
  title,
  long = false,
  children,
}: {
  title: string;
  long?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section className="space-y-2" aria-labelledby={id} data-print-keep={long ? undefined : true}>
      <h2 id={id} className="text-sm font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** Signature lines at the foot of a receipt or report (two, or more). */
export function DocSignatures({
  left,
  right,
  middle,
}: {
  left: string;
  right: string;
  middle?: string;
}) {
  return (
    <div className="flex flex-wrap justify-between gap-8 pt-10" data-print-keep>
      {(middle ? [left, middle, right] : [left, right]).map((label) => (
        <p key={label} className="min-w-48 border-t border-doc-border pt-1 text-sm text-doc-muted">
          {label}
        </p>
      ))}
    </div>
  );
}
