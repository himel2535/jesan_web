import type { FormHTMLAttributes, ReactNode } from 'react';
import { cn } from './cn';

/**
 * Layout for the input pages: one full-width, flat panel (no blur — forms can be long) with
 * hairline-separated sections, and the Save / Cancel row below it. Only layout; no logic.
 */
export function FormCard({ className, ...props }: FormHTMLAttributes<HTMLFormElement>) {
  return <form noValidate className={cn('space-y-2 md:space-y-2.5', className)} {...props} />;
}

export function FormPanel({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        'divide-y divide-border rounded-card border border-border bg-surface text-fg',
        className,
      )}
    >
      {children}
    </div>
  );
}

export interface FormSectionProps {
  /** Visible heading. Omit for a section that is only fields. */
  title?: string;
  description?: string;
  /** Id for the heading, so the section is labelled for screen readers. */
  headingId?: string;
  className?: string;
  children: ReactNode;
}

export function FormSection({
  title,
  description,
  headingId,
  className,
  children,
}: FormSectionProps) {
  return (
    <section
      aria-labelledby={title ? headingId : undefined}
      className={cn('space-y-2 p-2.5 sm:p-3 md:space-y-2.5', className)}
    >
      {title ? (
        <div>
          <h2 id={headingId} className="text-base font-semibold text-fg">
            {title}
          </h2>
          {description ? <p className="mt-0.5 text-sm text-fg-muted">{description}</p> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/**
 * Short fields side by side, also on a phone (two names, balance and limit, date and days, amount
 * and method). An odd last field takes the whole row there; long fields (customer, address, note)
 * stay full width, outside a grid. `formGrid3` goes to three columns from `lg`.
 */
export const formGrid =
  'grid grid-cols-2 items-start gap-2 md:gap-2.5 [&>*]:min-w-0 max-sm:[&>:last-child:nth-child(odd)]:col-span-2';
export const formGrid3 = `${formGrid} lg:grid-cols-3`;

export function FormRow({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn(formGrid, className)}>{children}</div>;
}

/**
 * Save / Cancel. On a phone the bar sticks to the bottom of the screen while the form is on
 * screen, so saving never needs a scroll to the end; the first button takes the room, Cancel is
 * narrower. From `md` up it is the plain row under the form.
 */
export function FormActions({ children }: { children: ReactNode }) {
  return (
    <div
      data-form-actions
      className={cn(
        'flex flex-wrap gap-2',
        'max-md:sticky max-md:bottom-0 max-md:z-10 max-md:-mx-2 max-md:flex-nowrap max-md:border-t max-md:border-border max-md:bg-surface max-md:px-2 max-md:pt-2 max-md:pb-[max(0.5rem,env(safe-area-inset-bottom))]',
        'max-md:[&>*:first-child]:flex-[2] max-md:[&>*:not(:first-child)]:flex-1',
      )}
    >
      {children}
    </div>
  );
}

export type FormStepTint = 'sky' | 'mint' | 'peach' | 'lilac';

// Literal class names (Tailwind reads them at build time); every one is a theme token.
const stepTint: Record<FormStepTint, string> = {
  sky: 'bg-tint-sky',
  mint: 'bg-tint-mint',
  peach: 'bg-tint-peach',
  lilac: 'bg-tint-lilac',
};

export interface FormStepProps {
  /** 1, 2, 3 … shown as plain text in a circle (no icons). */
  step: number;
  title: string;
  /** One line that says what to do here. */
  help: string;
  /** A soft pastel background for the parts that matter most. Plain surface when omitted. */
  tint?: FormStepTint;
  headingId: string;
  children: ReactNode;
}

/**
 * One step of a long form, as its own card: a numbered title, one line of help, then the fields.
 * The number and the help line tell the person where to go next.
 */
export function FormStep({ step, title, help, tint, headingId, children }: FormStepProps) {
  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        'space-y-2 rounded-card border border-border p-2.5 text-fg sm:p-3 md:space-y-2.5',
        tint ? stepTint[tint] : 'bg-surface',
      )}
    >
      <div className="flex items-start gap-1.5">
        <span
          aria-hidden
          className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-[13px] font-semibold tabular-nums md:size-8 md:text-sm"
        >
          {step}
        </span>
        <div>
          <h2 id={headingId} className="text-base leading-7 font-semibold md:text-lg md:leading-8">
            {title}
          </h2>
          <p className="text-xs text-fg-muted md:text-sm">{help}</p>
        </div>
      </div>
      {children}
    </section>
  );
}
