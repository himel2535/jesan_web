'use client';

import { FormSkeleton } from '@/core/ui/skeleton';
import { LoadError } from '../master-data/shared/states';
import { useInvestor } from './api';
import { InvestorForm } from './investor-form';

/** Loads the investor, then shows the form with its current values. */
export function InvestorEdit({
  slug,
  businessId,
  id,
}: {
  slug: string;
  businessId: string;
  id: string;
}) {
  const query = useInvestor(slug, businessId, id);
  if (query.isPending) return <FormSkeleton />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  return <InvestorForm slug={slug} businessId={businessId} investor={query.data} />;
}
