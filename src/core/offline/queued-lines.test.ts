import { describe, expect, it } from 'vitest';
import { isQueuedLineRef, queuedLineRef, realLineId } from './queued-lines';

const saved = [{ productId: 'p1' }, { productId: 'p2' }, { productId: 'p1' }];
const served = [
  { id: 'l1', product: { id: 'p1' } },
  { id: 'l2', product: { id: 'p2' } },
  { id: 'l3', product: { id: 'p1' } },
];

describe('queued order lines', () => {
  it('names a line by its place and recognises the name', () => {
    expect(queuedLineRef(2)).toBe('outbox-line:2');
    expect(isQueuedLineRef('outbox-line:0')).toBe(true);
    expect(isQueuedLineRef('3f2a')).toBe(false);
    expect(isQueuedLineRef(undefined)).toBe(false);
  });

  it('finds the real id by product, and by which time the product appears', () => {
    expect(realLineId('outbox-line:0', saved, served)).toBe('l1');
    expect(realLineId('outbox-line:1', saved, served)).toBe('l2');
    // The same product twice: the second place gets the second line, not the first again.
    expect(realLineId('outbox-line:2', saved, served)).toBe('l3');
  });

  it('gives null when the order does not show the line', () => {
    expect(realLineId('outbox-line:5', saved, served)).toBeNull();
    expect(realLineId('outbox-line:2', saved, served.slice(0, 2))).toBeNull();
    expect(realLineId('outbox-line:x', saved, served)).toBeNull();
  });
});
