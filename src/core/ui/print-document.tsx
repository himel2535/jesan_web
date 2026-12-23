'use client';

import { Printer } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useId, type ReactNode } from 'react';
import { useCurrentLetterhead, type LetterheadLines } from '@/core/print/letterhead';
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
        <LetterheadHead
          documentTitle={documentTitle}
          number={number}
          subtitle={subtitle}
          numberLabel={t('numberLabel')}
        />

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

/**
 * The head of every printed sheet, drawn the way the business's own paper pad is printed:
 * the lime wave across the top, the trading name in deep green under it, then the proprietor,
 * what the business deals in and its distributorship, the address and numbers between two
 * hairlines, and last the row that the pad leaves blank for "SL No." and "DATE" — here the
 * document's own name, number and date.
 *
 * The wording is the business's own (`GET settings/letterhead`), never this file's: a business
 * that has set none prints its name alone, which is what a sheet did before the head existed.
 */
function LetterheadHead({
  documentTitle,
  number,
  subtitle,
  numberLabel,
}: {
  documentTitle: string;
  number?: string;
  subtitle?: string;
  numberLabel: string;
}) {
  const { lines } = useCurrentLetterhead();
  return (
    <header className="rounded-t-card bg-doc-paper print:rounded-none" data-print-keep>
      <LetterheadWave />
      {/* `relative`: the wave above is positioned, so without it the wave paints over the name. */}
      <div className="relative -mt-[6%] px-8 text-right sm:px-10">
        {lines.tradeName ? (
          <p className="text-[2rem] leading-none font-extrabold text-doc-band-fg sm:text-[2.4rem]">
            {lines.tradeName}
          </p>
        ) : null}
        <LetterheadLine text={lines.proprietor} className="mt-2 font-bold" />
        <LetterheadLine text={lines.tagline} className="font-bold" />
        {lines.distributor ? (
          <p className="text-sm font-bold text-doc-band-fg underline underline-offset-4">
            {lines.distributor}
          </p>
        ) : null}
      </div>
      <ContactRule lines={lines} />
      <div className="mx-8 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-doc-rule py-2 sm:mx-10">
        <h1 className="text-lg font-extrabold tracking-[0.12em] text-doc-accent uppercase">
          {documentTitle}
        </h1>
        <p className="text-sm">
          {number ? (
            <span className="mr-4">
              {numberLabel} <span className="font-mono font-bold">{number}</span>
            </span>
          ) : null}
          {subtitle ? <span className="font-semibold">{subtitle}</span> : null}
        </p>
      </div>
    </header>
  );
}

function LetterheadLine({ text, className }: { text: string | null; className?: string }) {
  if (!text) return null;
  return <p className={cn('text-sm', className)}>{text}</p>;
}

/** Address and numbers on one line between two hairlines, as on the pad. */
function ContactRule({ lines }: { lines: LetterheadLines }) {
  const parts = [lines.address, ...lines.phones].filter((part): part is string => Boolean(part));
  if (parts.length === 0) return null;
  return (
    <p className="mx-8 mt-3 border-y border-doc-rule py-1.5 text-center text-sm font-semibold sm:mx-10">
      {parts.join(' · ')}
    </p>
  );
}

/**
 * The pad's printed wave: a cream wash, the bright lime over it, the lime-green sweep and a
 * soft olive shadow, with the paper curving back in at the foot. Decoration only — it carries
 * no text and is hidden from screen readers. `print-color-adjust: exact` on `.doc-scope` keeps
 * it on paper, where a browser would otherwise drop the ink.
 */
function LetterheadWave() {
  return (
    <div className="relative h-24 overflow-hidden rounded-t-card sm:h-28 print:rounded-none">
      <svg
        aria-hidden
        viewBox="0 0 800 130"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full"
      >
        <rect width="800" height="130" fill="var(--doc-band-wash)" />
        <path d="M0 0h800v58c-150 46-320 10-470 36C210 110 110 106 0 84Z" fill="var(--doc-band)" />
        <path
          d="M0 0c150 34 300 2 450 30 110 20 230 16 350-12v34c-150 42-320 6-470 32C210 112 110 108 0 86Z"
          fill="var(--doc-band-2)"
        />
        <path
          d="M0 0c130 30 270 2 400 26 100 18 250 16 400-14v16C650 58 520 62 410 44 280 22 130 42 0 18Z"
          fill="var(--doc-band-3)"
          opacity="0.5"
        />
        <path
          d="M0 130h800v-30c-150 42-320 6-470 32C210 136 110 132 0 112Z"
          fill="var(--doc-paper)"
        />
      </svg>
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
  // Nothing to say: the sheet's own head already names the issuer, so no empty "From" label.
  if (shown.length === 0) return null;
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
      <h2 id={id} className="text-sm font-bold print:break-after-avoid">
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
