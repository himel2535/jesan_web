export { useOffline, useIsOnline } from './offline-context';
export { OfflineFallbackProvider } from './offline-context';
export { useOfflineMutation, type OfflineMutationConfig, type OfflineMutationInput } from './hooks';
export { enqueue } from './outbox';
export {
  getCachedReferenceData,
  syncAllReferenceData,
  DEALERSHIP_REF_DATA,
  type RefDataConfig,
} from './reference-data';
export { isOnline, registerBackgroundSync } from './connectivity';
export type { OutboxEntry, OutboxStatus, ReferenceDataEntry, SyncMetaEntry } from './db';
