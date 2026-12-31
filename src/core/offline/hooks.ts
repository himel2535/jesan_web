'use client';

import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';
import { useCallback } from 'react';
import { apiFetch } from '@/core/api/client';
import { ApiError } from '@/core/api/errors';
import { useSession } from '@/core/auth/session-context';
import { useOffline } from './provider';
import { enqueue } from './outbox';

export interface OfflineMutationConfig<TInput, TResponse> {
  type: string;
  endpoint: (input: TInput) => string;
  refreshEntities: readonly string[];
  /** Module name for query key invalidation, e.g. 'dealership'. */
  module: string;
  slug: string;
  businessId: string;
  onSuccess?: (response: TResponse, wasOffline: boolean) => void;
  onQueued?: () => void;
  onError?: (error: ApiError) => void;
}

export interface OfflineMutationInput<TInput> {
  input: TInput;
  idempotencyKey: string;
}

export function useOfflineMutation<TInput, TResponse = unknown>(
  config: OfflineMutationConfig<TInput, TResponse>,
): UseMutationResult<
  { response: TResponse | null; queued: boolean },
  ApiError,
  OfflineMutationInput<TInput>
> {
  const { isOnline, refreshCounts } = useOffline();
  const { user } = useSession();
  const queryClient = useQueryClient();

  const invalidate = useCallback(
    () =>
      Promise.all(
        config.refreshEntities.map((entity) =>
          queryClient.invalidateQueries({
            queryKey: [config.module, config.businessId, entity],
          }),
        ),
      ),
    [queryClient, config.refreshEntities, config.businessId, config.module],
  );

  return useMutation<
    { response: TResponse | null; queued: boolean },
    ApiError,
    OfflineMutationInput<TInput>
  >({
    mutationFn: async ({ input, idempotencyKey }) => {
      if (isOnline) {
        const response = await apiFetch<TResponse>(config.endpoint(input), {
          method: 'POST',
          body: input,
          headers: { 'Idempotency-Key': idempotencyKey },
        });
        return { response, queued: false };
      }

      await enqueue({
        type: config.type,
        endpoint: config.endpoint(input),
        method: 'POST',
        body: input,
        idempotencyKey,
        slug: config.slug,
        businessId: config.businessId,
        userId: user.id,
      });

      await refreshCounts();
      return { response: null, queued: true };
    },
    onSuccess: (result) => {
      if (result.queued) {
        config.onQueued?.();
      } else {
        void invalidate();
        config.onSuccess?.(result.response!, false);
      }
    },
    onError: (error) => {
      config.onError?.(error);
    },
  });
}
