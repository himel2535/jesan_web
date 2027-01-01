'use client';

import { useCurrentBusiness } from '@/core/auth/session-context';
import { OutboxBadge } from './outbox-badge';

/** Wrapper that shows the outbox badge only inside a business context. */
export function OutboxBadgeInTopbar() {
  const business = useCurrentBusiness();
  if (!business) return null;
  return <OutboxBadge slug={business.slug} />;
}
