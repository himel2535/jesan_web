'use client';

import { createContext, useContext } from 'react';

const OverviewReady = createContext(true);

/**
 * The dashboard asks the API for its first-paint figures in ONE request (`dashboard/overview`) and
 * files each part under the key its own query uses. Until that request has answered (or failed),
 * the individual queries wait, so they find their data in place instead of each going out for it.
 * Outside the dashboard there is no gate and every query runs at once, as before.
 */
export const OverviewGate = OverviewReady.Provider;

export function useOverviewReady(): boolean {
  return useContext(OverviewReady);
}
