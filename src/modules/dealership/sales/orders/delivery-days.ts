import { addDays } from '@/core/lib/date-math';
import type { DeliveryWindow } from '../types';

/** The longest "within N days" the form takes (a year); the API only needs a date on or after the order. */
export const MAX_DELIVERY_DAYS = 365;

/** The quick picks next to the days field. */
export const DELIVERY_DAY_CHIPS = [0, 2, 3, 7, 15] as const;

/** "5" → 5; empty, signs, decimals or more than the limit → null. */
export function parseDays(text: string): number | null {
  const value = text.trim();
  if (!/^\d{1,3}$/.test(value)) return null;
  const n = Number(value);
  return n <= MAX_DELIVERY_DAYS ? n : null;
}

/**
 * The API keeps a coarse window next to the exact date (docs/API.md §11): today, two days or a
 * week. The person types days; the date is `orderDate + days`, and the window is the smallest
 * one that holds that many days (3 or more → one_week).
 */
export function windowForDays(days: number): DeliveryWindow {
  if (days <= 0) return 'today';
  if (days <= 2) return 'two_days';
  return 'one_week';
}

/** The promised date for an order date and a days text, or null while either is unusable. */
export function promisedDate(orderDate: string, daysText: string): string | null {
  const days = parseDays(daysText);
  return days === null ? null : addDays(orderDate, days);
}
