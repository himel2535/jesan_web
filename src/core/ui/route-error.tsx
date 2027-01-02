'use client';

import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { Button } from '@/core/ui/button';
import { EmptyState } from '@/core/ui/empty-state';

/** Shared body of route `error.tsx` files: a message and a retry button. */
export function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations();

  useEffect(() => {
    console.error(error);
  }, [error]);

  // With no connection, a short technical line (never an API message) tells what broke.
  const offline = typeof navigator !== 'undefined' && !navigator.onLine;
  const technical = offline && error.name !== 'ApiError' ? `${error.name}: ${error.message}` : null;

  return (
    <>
      <EmptyState
        icon={TriangleAlert}
        title={t('errors.title')}
        description={t('errors.description')}
        action={
          <Button
            onClick={() => {
              // With no connection the page itself may be the wrong copy: reload it, so the worker
              // hands over the right one (or says plainly that it is not saved).
              if (typeof navigator !== 'undefined' && !navigator.onLine) window.location.reload();
              else reset();
            }}
          >
            {t('common.retry')}
          </Button>
        }
      />
      {technical ? (
        <p className="mt-2 text-center text-xs break-words text-fg-muted">
          {technical.slice(0, 160)}
        </p>
      ) : null}
    </>
  );
}
