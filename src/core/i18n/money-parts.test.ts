import { describe, expect, it } from 'vitest';
import { moneyParts } from './money-parts';

const parts = (
  crore: string | null,
  lakh: string | null,
  thousand: string | null,
  rest: string | null,
) => ({
  negative: false,
  crore,
  lakh,
  thousand,
  rest,
});

describe('moneyParts', () => {
  it.each([
    ['25000000', parts('2', '50', null, null)],
    ['25075430', parts('2', '50', '75', '430')],
    ['1000', parts(null, null, '1', null)],
    ['99999', parts(null, null, '99', '999')],
    ['100000', parts(null, '1', null, null)],
    ['1205005', parts(null, '12', '5', '5')],
    ['10000000', parts('1', null, null, null)],
    ['999999999999', parts('99999', '99', '99', '999')],
    ['2,50,00,000', parts('2', '50', null, null)],
    ['২৫০০০০০০', parts('2', '50', null, null)],
    ['0025000.00', parts(null, null, '25', null)],
    ['12000.5', parts(null, null, '12', '0.50')],
    ['12570.50', parts(null, null, '12', '570.50')],
  ])('cuts %s', (typed, expected) => {
    expect(moneyParts(typed)).toEqual(expected);
  });

  it('marks an advance (negative) amount', () => {
    expect(moneyParts('-250000')).toEqual({ ...parts(null, '2', '50', null), negative: true });
  });

  it.each(['', '0', '999', '000999', '-500', 'abc', '12a000', '1000000000000'])(
    'says nothing for %j',
    (typed) => {
      expect(moneyParts(typed)).toBeNull();
    },
  );
});
