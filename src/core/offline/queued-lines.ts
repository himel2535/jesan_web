/**
 * A record written against an order that is still in the outbox cannot name that order's lines by
 * their ids (the server makes them). It names them by position in the order as it was saved
 * (`outbox-line:<n>`); once the order has reached the server, the position is turned into the
 * real id by the product and which time that product appears (the API keeps no other handle).
 */

export const QUEUED_LINE_PREFIX = 'outbox-line:';

export function queuedLineRef(index: number): string {
  return `${QUEUED_LINE_PREFIX}${index}`;
}

export function isQueuedLineRef(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith(QUEUED_LINE_PREFIX);
}

interface SavedLine {
  productId: string;
}
interface ServerLine {
  id: string;
  product: { id: string };
}

/** The server's id of the line saved at `ref`, or `null` when the order does not show it. */
export function realLineId(
  ref: string,
  savedLines: readonly SavedLine[],
  serverLines: readonly ServerLine[],
): string | null {
  const index = Number(ref.slice(QUEUED_LINE_PREFIX.length));
  const saved = savedLines[index];
  if (!Number.isInteger(index) || !saved) return null;
  const nth = savedLines.slice(0, index).filter((l) => l.productId === saved.productId).length;
  const same = serverLines.filter((l) => l.product.id === saved.productId);
  return same[nth]?.id ?? null;
}
