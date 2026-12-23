'use client';

import {
  CalendarClock,
  CalendarDays,
  CircleCheck,
  ClipboardCheck,
  ExternalLink,
  FileText,
  ListChecks,
  MessageSquareText,
  SearchX,
  TriangleAlert,
  User,
  UserCheck,
} from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
import { useErrorMessage } from '@/core/api/field-errors';
import { ApiError } from '@/core/api/errors';
import { useCan } from '@/core/auth/can';
import { useSession } from '@/core/auth/session-context';
import { useFormat } from '@/core/i18n/use-format';
import { ConfirmDialog } from '@/core/ui/confirm-dialog';
import {
  Breadcrumbs,
  DetailHero,
  DetailPage,
  DetailSection,
  DetailSections,
  detailTable,
  heroButtonClass,
  type DetailField,
} from '@/core/ui/detail-page';
import { StatusPage } from '@/core/ui/status-page';
import { DetailSkeleton } from '@/core/ui/skeleton';
import { Field, describedBy, inputClass } from '@/core/ui/text-field';
import { cn } from '@/core/ui/cn';
import { useChangeRequest, useDecide, type Decision } from './api';
import { recordHref, useChangeEntities } from './context';
import {
  StatusPill,
  fieldOfImpact,
  kindOfImpact,
  useChangeLabels,
  useDeltaText,
  useValueText,
} from './display';
import { LoadFailed } from './list';
import type { ChangeRequest } from './types';

export const NOTE_MIN = 3;
export const NOTE_MAX = 500;

/** Reject needs a note (3–500); approve takes an optional one (≤ 500); withdraw none. */
export function noteError(decision: Decision, note: string): 'required' | 'tooLong' | null {
  const n = note.trim().length;
  if (n > NOTE_MAX) return 'tooLong';
  if (decision === 'reject' && n < NOTE_MIN) return 'required';
  return null;
}

/**
 * One change request. Proposed values are read-only: an approver cannot alter them (reject with
 * a note and change the record directly instead). Approve/Reject only for someone else's pending,
 * up-to-date request with `change.approve`; Withdraw only for your own pending request. Your own
 * request never shows Approve or Reject.
 */
export function ApprovalDetail({ slug, id }: { slug: string; id: string }) {
  const t = useTranslations('approvals');
  const format = useFormat();
  const labels = useChangeLabels();
  const valueText = useValueText();
  const entities = useChangeEntities();
  const { user } = useSession();
  const canApprove = useCan('change.approve');
  const query = useChangeRequest(slug, id);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const base = `/b/${encodeURIComponent(slug)}/approvals`;

  // No server-rendered header on this page, so this skeleton is the whole screen: give it the
  // shape of the record page that follows.
  if (query.isPending) return <DetailSkeleton />;
  if (query.isError) {
    if (query.error instanceof ApiError && query.error.status === 404) {
      return (
        <StatusPage
          icon={SearchX}
          title={t('notFoundTitle')}
          description={t('notFoundDescription')}
          action={
            <Link href={base} prefetch={false} className="text-sm font-medium underline">
              {t('back')}
            </Link>
          }
        />
      );
    }
    return <LoadFailed error={query.error} onRetry={() => void query.refetch()} />;
  }

  const r: ChangeRequest = query.data;
  const isOwn = r.requestedBy.id === user.id;
  const pending = r.status === 'pending';
  const stale = r.isStale || r.status === 'stale';
  const href = recordHref(entities, slug, r.entityType, r.entityId);
  const mayDecide = canApprove && !isOwn && pending;
  const fields = Array.from(
    new Set([...Object.keys(r.snapshot ?? {}), ...Object.keys(r.proposedChange ?? {})]),
  );
  const when = (iso: string) => format.date(iso, { dateStyle: 'medium', timeStyle: 'short' });

  const facts: DetailField[] = [
    {
      icon: <FileText />,
      label: t('detail.record'),
      value: `${labels.entityType(r.entityType)} · ${r.entityLabel}`,
    },
    { icon: <User />, label: t('detail.requestedBy'), value: r.requestedBy.name },
    { icon: <CalendarDays />, label: t('detail.requestedAt'), value: when(r.requestedAt) },
    ...(r.decidedBy
      ? [{ icon: <UserCheck />, label: t('detail.decidedBy'), value: r.decidedBy.name }]
      : []),
    ...(r.decidedAt
      ? [{ icon: <CalendarClock />, label: t('detail.decidedAt'), value: when(r.decidedAt) }]
      : []),
    ...(r.appliedAt
      ? [{ icon: <CircleCheck />, label: t('detail.appliedAt'), value: when(r.appliedAt) }]
      : []),
  ];
  const home = `/b/${encodeURIComponent(slug)}`;
  const secondary =
    'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium';

  return (
    <DetailPage>
      <Breadcrumbs
        homeHref={home}
        items={[{ label: t('title'), href: base }, { label: r.entityLabel }]}
      />
      <DetailHero
        icon={<ClipboardCheck />}
        title={r.entityLabel}
        subtitle={t('detail.title')}
        status={<StatusPill status={r.status} />}
        extra={
          <>
            {pending && isOwn ? (
              <button
                type="button"
                onClick={() => (setNotice(null), setDecision('cancel'))}
                className={cn(
                  secondary,
                  'border border-[var(--dash-border)] bg-[var(--dash-surface)] text-[var(--dash-fg)] hover:bg-surface-muted',
                )}
              >
                {t('actions.cancel')}
              </button>
            ) : null}
            {mayDecide ? (
              <button
                type="button"
                onClick={() => (setNotice(null), setDecision('reject'))}
                className={cn(secondary, 'bg-danger text-danger-fg hover:opacity-90')}
              >
                {t('actions.reject')}
              </button>
            ) : null}
          </>
        }
        primaryAction={
          mayDecide && !stale ? (
            <button
              type="button"
              onClick={() => (setNotice(null), setDecision('approve'))}
              className={heroButtonClass}
            >
              {t('actions.approve')}
            </button>
          ) : null
        }
      />

      <div role="status" aria-live="polite">
        {notice ? (
          <p className="rounded-card border border-[var(--dash-success)] bg-[var(--dash-green-card-bg)] px-2 py-1.5 text-sm font-medium text-[var(--dash-success)]">
            {notice}
          </p>
        ) : null}
      </div>

      {stale ? (
        <div className="flex gap-1.5 rounded-card border border-[var(--dash-warning)] bg-[var(--dash-orange-card-bg)] px-2 py-1.5 text-sm">
          <TriangleAlert aria-hidden className="size-5 shrink-0 text-[var(--dash-warning)]" />
          <div className="space-y-1">
            <p className="font-semibold text-[var(--dash-fg)]">{t('stale.title')}</p>
            <p className="text-[var(--dash-fg-muted)]">{t('stale.body')}</p>
            {href ? (
              <Link
                href={href}
                prefetch={false}
                className="font-medium text-[var(--dash-fg)] underline"
              >
                {t('stale.link')}
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}

      {pending && isOwn ? (
        <p className="text-sm text-[var(--dash-fg-muted)]">{t('ownRequest')}</p>
      ) : null}

      <DetailSections>
        <DetailSection
          icon={<ClipboardCheck />}
          title={t('detail.title')}
          rows={facts}
          action={
            href ? (
              <Link
                href={href}
                prefetch={false}
                className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-[var(--dash-primary)] hover:underline"
              >
                <ExternalLink aria-hidden className="size-4" />
                {t('detail.openRecord')}
              </Link>
            ) : null
          }
        />
        <DetailSection icon={<MessageSquareText />} title={t('detail.reason')}>
          <p className="py-2 text-sm whitespace-pre-wrap text-[var(--dash-fg)]">{r.reason}</p>
          {r.decisionNote ? (
            <div className="mt-2 border-t border-[var(--dash-border)] pt-1.5">
              <h3 className="text-sm font-semibold text-[var(--dash-fg)]">
                {t('detail.decisionNote')}
              </h3>
              <p className="mt-1 text-sm whitespace-pre-wrap text-[var(--dash-fg)]">
                {r.decisionNote}
              </p>
            </div>
          ) : null}
        </DetailSection>
      </DetailSections>

      <DetailSection icon={<ListChecks />} title={t('detail.values')}>
        {r.kind === 'void' ? (
          <p className="py-2 text-sm">{t('detail.voidRequest')}</p>
        ) : fields.length === 0 ? (
          <p className="py-2 text-sm text-[var(--dash-fg-muted)]">{t('detail.noValues')}</p>
        ) : (
          <div className={detailTable.wrap}>
            <table className={detailTable.table}>
              <thead className={detailTable.head}>
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium sm:px-5">
                    {t('detail.field')}
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    {t('detail.before')}
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium sm:px-5">
                    {t('detail.proposed')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {fields.map((field) => (
                  <tr key={field} className={detailTable.row}>
                    <th scope="row" className="px-4 py-3 font-medium sm:px-5">
                      {labels.field(field)}
                    </th>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {valueText(field, r.snapshot?.[field])}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums sm:px-5">
                      {valueText(field, r.proposedChange?.[field])}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DetailSection>

      {r.impact && r.impact.length > 0 ? <ImpactList impact={r.impact} /> : null}

      {decision ? (
        <DecisionDialog
          slug={slug}
          request={r}
          decision={decision}
          onClose={() => setDecision(null)}
          onDone={(message) => {
            setDecision(null);
            setNotice(message);
          }}
        />
      ) : null}
    </DetailPage>
  );
}

function DecisionDialog({
  slug,
  request,
  decision,
  onClose,
  onDone,
}: {
  slug: string;
  request: ChangeRequest;
  decision: Decision;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const t = useTranslations('approvals.actions');
  const id = useId();
  const errorMessage = useErrorMessage();
  const decide = useDecide(slug);
  const [note, setNote] = useState('');
  const [showNoteError, setShowNoteError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const problem = noteError(decision, note);
  const noteMessage =
    showNoteError && problem
      ? problem === 'tooLong'
        ? t('noteTooLong')
        : t('noteRequired')
      : undefined;

  const confirm = async () => {
    if (inFlight.current) return;
    if (problem) return setShowNoteError(true);
    inFlight.current = true;
    setError(null);
    try {
      await decide.mutateAsync({ request, decision, note: note.trim() || undefined });
      onDone(
        decision === 'approve'
          ? t('approved')
          : decision === 'reject'
            ? t('rejected')
            : t('cancelled'),
      );
    } catch (cause) {
      const split = errorMessage.split(cause, ['note'] as const);
      if (split.fields.note) {
        setShowNoteError(false);
        setError(split.fields.note);
      } else setError(split.form);
    } finally {
      inFlight.current = false;
    }
  };

  const title =
    decision === 'approve'
      ? t('approveTitle')
      : decision === 'reject'
        ? t('rejectTitle')
        : t('cancelTitle');
  const body =
    decision === 'approve'
      ? t('approveBody')
      : decision === 'reject'
        ? t('rejectBody')
        : t('cancelBody');
  const label =
    decision === 'approve' ? t('approve') : decision === 'reject' ? t('reject') : t('cancel');
  const pendingLabel =
    decision === 'approve'
      ? t('approving')
      : decision === 'reject'
        ? t('rejecting')
        : t('cancelling');

  return (
    <ConfirmDialog
      open
      title={title}
      confirmLabel={label}
      cancelLabel={t('close')}
      danger={decision === 'reject'}
      pending={decide.isPending}
      pendingLabel={pendingLabel}
      error={error}
      onCancel={() => (decide.isPending ? undefined : onClose())}
      onConfirm={() => void confirm()}
    >
      <div className="space-y-2">
        <p>{body}</p>
        {decision === 'cancel' ? null : (
          <Field
            id={`${id}-note`}
            label={decision === 'reject' ? t('note') : t('noteOptional')}
            hint={t('noteHint')}
            error={noteMessage}
          >
            <textarea
              id={`${id}-note`}
              rows={3}
              maxLength={NOTE_MAX + 50}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              required={decision === 'reject'}
              aria-invalid={Boolean(noteMessage) || undefined}
              aria-describedby={describedBy(`${id}-note`, {
                hint: true,
                error: Boolean(noteMessage),
              })}
              className={cn(inputClass, 'min-h-24 py-2')}
            />
          </Field>
        )}
      </div>
    </ConfirmDialog>
  );
}

/** Effect if approved (pending only); translated by stable key, values formatted, money as text. */
export function ImpactList({
  impact,
  title,
}: {
  impact: NonNullable<ChangeRequest['impact']>;
  title?: string;
}) {
  const t = useTranslations('approvals');
  const labels = useChangeLabels();
  const valueText = useValueText();
  const deltaText = useDeltaText();
  return (
    <section className="space-y-2">
      <h2 className="text-base font-semibold">{title ?? t('detail.impact')}</h2>
      <ul className="divide-y divide-border rounded-card border border-border bg-surface">
        {impact.map((line) => {
          const field = fieldOfImpact(line.key);
          const kind = kindOfImpact(line);
          const note = labels.note(line);
          return (
            <li key={line.key} className="space-y-1 px-4 py-3 text-sm">
              <p className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-medium">{labels.impact(line)}</span>
                <span className="tabular-nums">
                  {'before' in line ? valueText(field, line.before, kind) : null}
                  {'before' in line && 'after' in line ? ' → ' : null}
                  {'after' in line ? (
                    <span className="font-semibold">{valueText(field, line.after, kind)}</span>
                  ) : null}
                  {line.delta ? (
                    <span className="ml-2 text-xs text-fg-muted">
                      ({deltaText(line.delta, kind)})
                    </span>
                  ) : null}
                </span>
              </p>
              {note ? <p className="text-fg-muted">{note}</p> : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
