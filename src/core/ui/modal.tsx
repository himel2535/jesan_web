'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, type ReactNode } from 'react';
import { cn } from './cn';
import { useDialog } from './use-dialog';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  className?: string;
}

export function Modal({ open, onClose, title, children, className }: ModalProps) {
  const t = useTranslations('common');
  const ref = useDialog(open, onClose);
  const titleId = useId();

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={cn(
        // Phones: a sheet from the bottom, header fixed and the content scrolling.
        'mx-0 mt-auto mb-0 max-h-[92dvh] w-full max-w-full overflow-y-auto overscroll-contain rounded-t-2xl rounded-b-none glass p-0 text-fg',
        'md:m-auto md:max-h-[calc(100dvh-2rem)] md:w-[min(32rem,calc(100%-2rem))] md:rounded-card',
        className,
      )}
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 rounded-t-2xl border-b border-border bg-surface px-2.5 py-1.5 md:static md:rounded-t-card md:bg-transparent md:py-2">
        <h2 id={titleId} className="text-lg font-semibold">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('close')}
          className="inline-flex size-10 items-center justify-center rounded-lg hover:bg-surface-muted"
        >
          <X aria-hidden className="size-5" />
        </button>
      </div>
      <div className="px-2.5 py-2">{children}</div>
    </dialog>
  );
}
