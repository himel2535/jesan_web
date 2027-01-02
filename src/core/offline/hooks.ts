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
  /** Shown on the outbox row; the amount is what the user saw, the server's figure wins. */
  summary?: { party?: string; amount?: string };
  /** The queued entry this one refers to (its body holds `outbox:<id>`); it can only be queued. */
  dependsOn?: number;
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
    mutationFn: async ({ input, idempotencyKey, summary, dependsOn }) => {
      const queue = async () => {
        await enqueue({
          type: config.type,
          endpoint: config.endpoint(input),
          method: 'POST',
          body: input,
          idempotencyKey,
          slug: config.slug,
          businessId: config.businessId,
          userId: user.id,
          summary: summary ?? null,
          dependsOn: dependsOn ?? null,
        });
        await refreshCounts();
        return { response: null, queued: true };
      };

      // A record that names a queued one cannot be sent yet: the other does not exist on the server.
      if (!isOnline || dependsOn !== undefined) return queue();
      try {
        const response = await apiFetch<TResponse>(config.endpoint(input), {
          method: 'POST',
          body: input,
          headers: { 'Idempotency-Key': idempotencyKey },
        });
        return { response, queued: false };
      } catch (error) {
        // The signal dropped (or crawled) while saving: keep the work and send it later. The
        // same Idempotency-Key makes a request that did reach the server harmless to repeat.
        if (error instanceof ApiError && error.kind !== 'http') return queue();
        throw error;
      }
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
