'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiDownload, apiFetch } from '@/core/api/client';
import { ApiError } from '@/core/api/errors';
import { createModuleKeys } from '@/core/api/query-keys';
import { businessToday } from '@/core/i18n/format';
import { daysBetween } from '@/core/lib/date-math';
import { saveFile } from '@/core/lib/save-file';
import type {
  CreateUserInput,
  RoleUpdateResult,
  RolesMatrix,
  UserLookup,
  UsersPage,
} from './types';

/**
 * Query keys: ['settings', businessId, entity, …] (CLAUDE.md). A change invalidates only its own
 * entity of its own business — never the whole cache.
 */
export const settingsKeys = createModuleKeys('settings');

const base = (slug: string) => `/b/${encodeURIComponent(slug)}`;

export function useRolesMatrix(slug: string, businessId: string) {
  return useQuery({
    queryKey: settingsKeys.entity(businessId, 'roles'),
    queryFn: ({ signal }) => apiFetch<RolesMatrix>(`${base(slug)}/roles/permissions`, { signal }),
  });
}

export function saveRolePermissions(slug: string, roleKey: string, permissions: string[]) {
  return apiFetch<RoleUpdateResult>(
    `${base(slug)}/roles/${encodeURIComponent(roleKey)}/permissions`,
    { method: 'PUT', body: { permissions } },
  );
}

export function useUsers(slug: string, businessId: string, page: number) {
  return useQuery({
    queryKey: settingsKeys.list(businessId, 'users', { page }),
    queryFn: ({ signal }) =>
      apiFetch<UsersPage>(`${base(slug)}/users`, { query: { page }, signal }),
    // Keep the current page on screen while the next one loads.
    placeholderData: keepPreviousData,
  });
}

/**
 * User changes refresh only this business's user list (all its pages). A 404 ("user not found")
 * also refreshes it, since the list on screen is out of date.
 */
function useUsersMutation<TInput, TResult>(
  slug: string,
  businessId: string,
  run: (base: string, input: TInput) => Promise<TResult>,
  { invalidate = true }: { invalidate?: boolean } = {},
) {
  const queryClient = useQueryClient();
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: settingsKeys.entity(businessId, 'users') });
  return useMutation({
    mutationFn: (input: TInput) => run(base(slug), input),
    onSuccess: () => (invalidate ? refresh() : undefined),
    onError: (error) => (error instanceof ApiError && error.status === 404 ? refresh() : undefined),
  });
}

export function useCreateUser(slug: string, businessId: string) {
  return useUsersMutation(slug, businessId, (b, input: CreateUserInput) =>
    apiFetch<{ id: string; role: string }>(`${b}/users`, { method: 'POST', body: input }),
  );
}

export function useChangeRole(slug: string, businessId: string) {
  return useUsersMutation(slug, businessId, (b, input: { userId: string; roleKey: string }) =>
    apiFetch(`${b}/users/${encodeURIComponent(input.userId)}/role`, {
      method: 'PATCH',
      body: { roleKey: input.roleKey },
    }),
  );
}

export function useRemoveAccess(slug: string, businessId: string) {
  return useUsersMutation(slug, businessId, (b, input: { userId: string }) =>
    apiFetch(`${b}/users/${encodeURIComponent(input.userId)}/access`, { method: 'DELETE' }),
  );
}

export function useSetUserStatus(slug: string, businessId: string) {
  return useUsersMutation(slug, businessId, (b, input: { userId: string; isActive: boolean }) =>
    apiFetch(`${b}/users/${encodeURIComponent(input.userId)}/status`, {
      method: 'PATCH',
      body: { isActive: input.isActive },
    }),
  );
}

/** Nothing in the list changes on a reset, so no refetch. */
export function useResetPassword(slug: string, businessId: string) {
  return useUsersMutation(
    slug,
    businessId,
    (b, input: { userId: string; newPassword: string }) =>
      apiFetch(`${b}/users/${encodeURIComponent(input.userId)}/reset-password`, {
        method: 'POST',
        body: { newPassword: input.newPassword },
      }),
    { invalidate: false },
  );
}

/**
 * `POST users/lookup`: find an existing user by email or phone (in the body, never the URL).
 * A plain call, not a query or mutation, so the identifier never sits in TanStack's caches.
 */
export function lookupUser(slug: string, identifier: string) {
  return apiFetch<UserLookup>(`${base(slug)}/users/lookup`, {
    method: 'POST',
    body: { identifier },
  });
}

/** `POST users/:id/access`: give an existing user a role in this business. */
export function useGrantAccess(slug: string, businessId: string) {
  return useUsersMutation(slug, businessId, (b, input: { userId: string; roleKey: string }) =>
    apiFetch<{ id: string; role: string }>(
      `${b}/users/${encodeURIComponent(input.userId)}/access`,
      {
        method: 'POST',
        body: { roleKey: input.roleKey },
      },
    ),
  );
}

export interface ResetDatabaseResult {
  truncatedCount: number;
  truncatedTables: string[];
  preservedTables: string[];
}

/**
 * Development-only "Reset Database" (docs/API.md §14-ঘ). Everything cached in the browser is
 * stale afterwards, so this is the one place that marks every query stale (with a filter, which
 * the lint rule asks for) instead of a single entity.
 */
export function useResetDatabase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { password: string; confirmText: string }) =>
      apiFetch<ResetDatabaseResult>('/admin/reset-database', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ predicate: () => true }),
  });
}

/** The backup covers every business, so its key names none. */
const backupKey = settingsKeys.entity('all-businesses', 'backup');

/** One of the owner's computers that saves a backup by itself. */
export interface BackupComputer {
  name: string;
  lastBackupAt: string;
  daysAgo: number;
}

export interface BackupStatus {
  /** The last one downloaded here. */
  lastBackupAt: string | null;
  /** Calendar days since then, in the business time zone; null when there never was one. */
  daysAgo: number | null;
  /** The one that saved last comes first. */
  computers: BackupComputer[];
}

interface BackupStatusAnswer {
  lastBackupAt: string | null;
  /** Absent while the API is still the version before it. */
  computers?: { name: string; lastBackupAt: string }[];
}

const daysSince = (moment: string) => daysBetween(businessToday(new Date(moment)), businessToday());

const statusOf = ({ lastBackupAt, computers = [] }: BackupStatusAnswer): BackupStatus => ({
  lastBackupAt,
  daysAgo: lastBackupAt === null ? null : daysSince(lastBackupAt),
  computers: computers.map((one) => ({ ...one, daysAgo: daysSince(one.lastBackupAt) })),
});

/** `GET /admin/backup` (docs/API.md §14-গ২): when the last full backup was taken. */
export function useBackupStatus({ enabled }: { enabled: boolean }) {
  return useQuery({
    queryKey: backupKey,
    queryFn: ({ signal }) => apiFetch<BackupStatusAnswer>('/admin/backup', { signal }),
    select: statusOf,
    enabled,
  });
}

/** Everything of every business: measured at half a minute for 100,000 sales, so be patient. */
const BACKUP_TIMEOUT_MS = 5 * 60_000;

/** `POST /admin/backup`: makes the files and saves them on this device. */
export function useDownloadBackup() {
  const queryClient = useQueryClient();
  return useMutation({
    // The password goes with the mutation: forget both as soon as the dialog lets go of it.
    gcTime: 0,
    mutationFn: async (input: { password: string; language: string }) => {
      const file = await apiDownload('/admin/backup', {
        method: 'POST',
        body: input,
        timeoutMs: BACKUP_TIMEOUT_MS,
      });
      saveFile(file.blob, file.name ?? 'business-backup.zip');
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: backupKey }),
  });
}
