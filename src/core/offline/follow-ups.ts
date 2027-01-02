/**
 * What can be done next with a record still waiting in the outbox, by business type (the same
 * way `warm-pages.ts` lists the pages kept per type). The target form takes the outbox handle
 * (`outbox:<id>`) where it would take a real id.
 */
export interface FollowUp {
  /** The outbox entry type this is offered on. */
  type: string;
  /** Key under `offline` in the messages. */
  labelKey: 'deliverNow';
  permission: string;
  href: (slug: string, ref: string) => string;
}

export const FOLLOW_UPS_BY_TYPE: Record<string, readonly FollowUp[]> = {
  dealership: [
    {
      type: 'order',
      labelKey: 'deliverNow',
      permission: 'delivery.create',
      href: (slug, ref) =>
        `/b/${encodeURIComponent(slug)}/deliveries/new?orderId=${encodeURIComponent(ref)}`,
    },
  ],
};
