import type { FundPosition, FundSettings, InterBusiness } from './types';

/** What the server already asked for while the page was being sent (`core/api/early.ts`). */
export interface EarlyFund {
  settings: FundSettings | null;
  position: Promise<FundPosition | null>;
  interBusiness: Promise<InterBusiness | null>;
}
