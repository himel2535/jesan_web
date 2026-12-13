import type { FormHTMLAttributes, ReactNode } from 'react';
import { cn } from './cn';

/**
 * Layout for the input pages: one full-width, flat panel (no blur — forms can be long) with
 * hairline-separated sections, and the Save / Cancel row below it. Only layout; no logic.
 */
export function FormCard({ className, ...props }: FormHTMLAttributes<HTMLFormElement>) {
  return <form noValidate className={cn('space-y-5', className)} {...props} />;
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
      className={cn('space-y-4 p-5 sm:p-6', className)}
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
