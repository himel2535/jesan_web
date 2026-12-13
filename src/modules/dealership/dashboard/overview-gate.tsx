'use client';

import { createContext, useContext } from 'react';

/** Which half of the overview has answered (or failed): `core` = everything but the finance cards. */
export interface OverviewReady {
  core: boolean;
  finance: boolean;
}

const Everything: OverviewReady = { core: true, finance: true };
const OverviewReadyContext = createContext<OverviewReady>(Everything);

/**
 * The dashboard asks the API for its first-paint figures in TWO requests (`dashboard/overview`, the
 * cheap `core` half and the heavy `finance` half, started together) and files each part under the
 * key its own query uses. Until a half has answered (or failed), the individual queries of that
 * half wait, so they find their data in place instead of each going out for it, and the cheap
 * figures never wait for the heavy ones. Outside the dashboard there is no gate and every query
 * runs at once, as before.
 */
export const OverviewGate = OverviewReadyContext.Provider;

export function useOverviewReady(part: keyof OverviewReady = 'core'): boolean {
  return useContext(OverviewReadyContext)[part];
}
