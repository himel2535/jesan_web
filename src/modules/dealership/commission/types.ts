import type { AccountRef } from '../bank-accounts/types';
/**
 * Shapes of `/b/:slug/commission-*` (docs/API.md §10, Akij Cement, owner-only). Commission is
 * just money received plus the reason: no scheme, target or calculation. Money is a string.
 */

export interface CommissionEntry {
  id: string;
  /** The receipt number. */
  code: string;
  amount: string;
  receivedDate: string;
  /** Required for new entries; older rows may have none. */
  note: string | null;
  method?: string | null;
  account?: AccountRef | null;
  createdAt: string;
}

/** `GET commission-summary?fiscalYear=`: commission received July to June. */
export interface CommissionSummary {
  fiscalYear: number;
  totalReceived: string;
  entryCount: number;
}

export interface EntryInput {
  amount: string;
  receivedDate: string;
  note: string;
  method?: string;
  accountId?: string;
}

export interface EntryPatch {
  amount?: string;
  receivedDate?: string;
  note?: string;
  method?: string;
  accountId?: string;
}

/** `note` is `VarChar(500)`. */
export const COMMISSION_LIMITS = { note: 500 } as const;
