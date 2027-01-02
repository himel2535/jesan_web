'use client';

import { useEffect, useState } from 'react';
import { useSession } from '@/core/auth/session-context';
import type { OutboxEntry } from './db';
import { useOffline } from './provider';
import { listByBusiness } from './outbox';

/** What a form needs of a record still waiting in the outbox: a handle to name it, and its figures. */
export interface QueuedRecord {
  entryId: number;
  /** The id a record written against it carries until it is sent: `outbox:<entryId>`. */
  ref: string;
  summary: OutboxEntry['summary'];
  body: unknown;
}

export const QUEUED_PREFIX = 'outbox:';

export function isQueuedRef(value: string): boolean {
  return value.startsWith(QUEUED_PREFIX);
}

export function queuedEntryId(ref: string): number {
  return Number(ref.slice(QUEUED_PREFIX.length));
}

/**
 * This user's unsent records of one kind that match `accept` (for example the orders of the
 * customer being chosen). Reloads when the outbox changes.
 */
export function useQueuedRecords(
  type: string,
  businessId: string,
  accept: (body: unknown) => boolean,
  enabled = true,
): QueuedRecord[] {
  const { user } = useSession();
  const { pendingCount } = useOffline();
  const [records, setRecords] = useState<QueuedRecord[]>([]);

  useEffect(() => {
    let live = true;
    if (!enabled) return;
    void listByBusiness(businessId)
      .then((entries) => {
        if (!live) return;
        setRecords(
          entries
            .filter(
              (e) =>
                e.type === type &&
                e.userId === user.id &&
                (e.status === 'pending' || e.status === 'syncing') &&
                e.id !== undefined &&
                accept(e.body),
            )
            .map((e) => ({
              entryId: e.id!,
              ref: `${QUEUED_PREFIX}${e.id}`,
              summary: e.summary,
              body: e.body,
            })),
        );
      })
      .catch(() => live && setRecords([]));
    return () => {
      live = false;
    };
    // `accept` is a fresh function each render; what it looks at is named by `enabled` and its caller.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, businessId, user.id, pendingCount, enabled]);

  return enabled ? records : [];
}
