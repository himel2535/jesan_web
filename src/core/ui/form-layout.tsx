import type { FormHTMLAttributes, ReactNode } from 'react';
import { cn } from './cn';

/**
 * Layout for the input pages: one full-width, flat panel (no blur — forms can be long) with
 * hairline-separated sections, and the Save / Cancel row below it. Only layout; no logic.
 */
export function FormCard({ className, ...props }: FormHTMLAttributes<HTMLFormElement>) {
  return <form noValidate className={cn('space-y-2.5', className)} {...props} />;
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
      className={cn('space-y-2.5 p-2.5 sm:p-3', className)}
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

export function FormActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-2">{children}</div>;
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
        'space-y-2.5 rounded-card border border-border p-2.5 text-fg sm:p-3',
        tint ? stepTint[tint] : 'bg-surface',
      )}
    >
      <div className="flex items-start gap-1.5">
        <span
          aria-hidden
          className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-sm font-semibold tabular-nums"
        >
          {step}
        </span>
        <div>
          <h2 id={headingId} className="text-lg leading-8 font-semibold">
            {title}
          </h2>
          <p className="text-sm text-fg-muted">{help}</p>
        </div>
      </div>
      {children}
    </section>
  );
}
