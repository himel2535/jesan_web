'use client';

import { useEffect, useState } from 'react';
import type { FundPosition, FundSettings, InterBusiness } from './types';

/**
 * What the server already asked for while the page was being sent, so the figures do not wait for
 * the page's JavaScript. `null` when that request failed or was too slow: the browser then asks
 * itself, as it does for every later refresh.
 */
export interface EarlyFund {
  settings: FundSettings | null;
  position: Promise<FundPosition | null>;
  interBusiness: Promise<InterBusiness | null>;
}

/** Answers a page already used. Going back shows the same page object again, by then outdated. */
const used = new WeakSet<EarlyFund>();

/** The server's answers for the visit they were made for, and nothing on any later one. */
export function useEarlyFund(early: EarlyFund | undefined): EarlyFund | undefined {
  const [current] = useState(() => (early && !used.has(early) ? early : undefined));
  useEffect(() => {
    if (current) used.add(current);
  }, [current]);
  return current;
}
