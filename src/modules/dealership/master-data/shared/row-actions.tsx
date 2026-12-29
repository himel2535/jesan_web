'use client';

import { ChevronRight, EllipsisVertical, Eye } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useCurrentBusiness } from '@/core/auth/session-context';
import { createPortal } from 'react-dom';
import { ChangeRequestDialog, type RequestTarget } from '@/core/approvals/request-dialog';
import { cn } from '@/core/ui/cn';
import { Dropdown } from '@/core/ui/dropdown';
import { DeactivateDialog } from './deactivate-dialog';

const menuItem =
  'flex min-h-10 w-full items-center rounded-lg px-3 text-left text-sm hover:bg-surface-muted';

/**
 * Visible "Details" link for a row or card; its accessible name includes the record's name. On a
 * card (`variant="link"`) it is a quieter "Details ›" in the footer strip, still 40px high.
 */
export function DetailsLink({
  href,
  name,
  className,
  variant = 'button',
}: {
  href: string;
  name: string;
  className?: string;
  variant?: 'button' | 'link';
}) {
  const t = useTranslations('dealership.common');
  if (variant === 'link') {
    return (
      <Link
        href={href}
        prefetch={false}
        aria-label={t('detailsFor', { name })}
        className={cn(
          'inline-flex min-h-10 items-center gap-0.5 rounded-lg px-2 text-sm font-semibold text-fg hover:bg-surface-muted',
          className,
        )}
      >
        {t('details')}
        <ChevronRight aria-hidden className="size-4" />
      </Link>
    );
  }
  return (
    <Link
      href={href}
      prefetch={false}
      aria-label={t('detailsFor', { name })}
      className={cn(
        'inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-fg hover:bg-surface-muted',
        className,
      )}
    >
      <Eye aria-hidden className="size-4" />
      {t('details')}
    </Link>
  );
}

/**
 * Per-row "Actions" menu: Edit (with the manage permission) and Deactivate/Activate (with the
 * deactivate permission; reason required). Items the user may not use are left out, and with no
 * items the menu is not shown at all. There is no Delete: records are never deleted (DECISIONS.md).
 */
export function RowActions({
  name,
  isActive,
  editHref,
  onEdit,
  canDeactivate,
  onToggleActive,
  requestTarget,
  onRequestSent,
  extraItems = [],
}: {
  name: string;
  isActive: boolean;
  /** Edit as a page link (products, customers)… */
  editHref?: string;
  /** …or as an action (categories open a dialog). Leave both out without the manage permission. */
  onEdit?: () => void;
  canDeactivate: boolean;
  onToggleActive: (reason: string) => Promise<unknown>;
  /** "Request a correction" for someone with `change.request` but no direct permission. */
  requestTarget?: RequestTarget | null;
  onRequestSent?: (message: string) => void;
  /** More actions on top of the menu (e.g. "Add a route here" on an area), each a button. */
  extraItems?: { label: string; onClick: () => void }[];
}) {
  const t = useTranslations('dealership.common');
  const tr = useTranslations('approvals.request');
  const business = useCurrentBusiness();
  const [confirming, setConfirming] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const canEdit = Boolean(editHref || onEdit);
  if (!canEdit && !canDeactivate && !requestTarget && extraItems.length === 0) return null;

  return (
    <>
      <Dropdown
        label={t('actionsFor', { name })}
        triggerClassName="size-10 justify-center"
        panelClassName="w-48"
        trigger={<EllipsisVertical aria-hidden className="size-5" />}
      >
        {(close) => (
          <div className="flex flex-col gap-1">
            {extraItems.map((item) => (
              <button
                key={item.label}
                type="button"
                className={menuItem}
                onClick={() => {
                  close();
                  item.onClick();
                }}
              >
                {item.label}
              </button>
            ))}
            {editHref ? (
              <Link href={editHref} prefetch={false} onClick={close} className={menuItem}>
                {t('edit')}
              </Link>
            ) : onEdit ? (
              <button
                type="button"
                className={menuItem}
                onClick={() => {
                  close();
                  onEdit();
                }}
              >
                {t('edit')}
              </button>
            ) : null}
            {canDeactivate ? (
              <button
                type="button"
                className={cn(menuItem, isActive && 'text-danger')}
                onClick={() => {
                  close();
                  setConfirming(true);
                }}
              >
                {isActive ? t('deactivate') : t('activate')}
              </button>
            ) : null}
            {requestTarget ? (
              <button
                type="button"
                className={menuItem}
                onClick={() => {
                  close();
                  setRequesting(true);
                }}
              >
                {tr('button')}
              </button>
            ) : null}
          </div>
        )}
      </Dropdown>
      {requesting && requestTarget
        ? createPortal(
            <ChangeRequestDialog
              slug={business?.slug ?? ''}
              target={requestTarget}
              onClose={() => setRequesting(false)}
              onSent={(message) => {
                setRequesting(false);
                onRequestSent?.(message);
              }}
            />,
            document.body,
          )
        : null}
      <DeactivateDialog
        open={confirming}
        name={name}
        currentlyActive={isActive}
        onCancel={() => setConfirming(false)}
        onConfirm={async (reason) => {
          await onToggleActive(reason);
          setConfirming(false);
        }}
      />
    </>
  );
}
