import { serverApiGet } from '@/core/api/server';
import type { EarlyFund } from './early';
import type { FundPosition, FundSettings, InterBusiness } from './types';

/** How much longer than the session check the page may wait to say whether fund control is on. */
const SETTINGS_GRACE_MS = 200;

const orNull = <T>(request: Promise<T>): Promise<T | null> => request.catch(() => null);

/**
 * Asks for the fund figures as soon as the page is requested, beside the session check. The
 * position and the loans are not waited for: they follow the page in the same response. The
 * settings are, but hardly longer than `gate`, so the page can state the right on/off at once.
 */
export async function startFund(slug: string, gate: Promise<unknown>): Promise<EarlyFund> {
  const fund = `/b/${encodeURIComponent(slug)}/fund`;
  const position = orNull(serverApiGet<FundPosition>(`${fund}/position?check=false`));
  const interBusiness = orNull(serverApiGet<InterBusiness>(`${fund}/inter-business`));
  const settings = await Promise.race([
    orNull(serverApiGet<FundSettings>(`${fund}/settings`)),
    gate.then(() => new Promise<null>((done) => setTimeout(done, SETTINGS_GRACE_MS, null))),
  ]);
  return { settings, position, interBusiness };
}
