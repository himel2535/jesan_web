const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * `YYYY-MM-DD` plus whole days, as `YYYY-MM-DD`. Calendar maths in UTC so the user's time zone
 * and daylight saving can never move the day. Returns null for a bad date or a non-whole count.
 */
export function addDays(iso: string, days: number): string | null {
  const m = ISO.exec(iso);
  if (!m || !Number.isInteger(days)) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d + days));
  // Reject dates JS silently rolled over (2026-02-31).
  const back = new Date(Date.UTC(y, mo - 1, d));
  if (back.getUTCMonth() !== mo - 1) return null;
  return date.toISOString().slice(0, 10);
}

/** Whole days from one `YYYY-MM-DD` to a later one (negative when it is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}
