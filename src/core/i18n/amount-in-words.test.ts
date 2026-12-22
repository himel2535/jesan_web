import { describe, expect, it } from 'vitest';
import { moneyInWords } from './amount-in-words';

describe('moneyInWords', () => {
  it.each([
    ['0.00', 'zero', 'শূন্য'],
    ['21', 'twenty-one', 'একুশ'],
    ['500.00', 'five hundred', 'পাঁচশত'],
    ['120500.00', 'one lakh twenty thousand five hundred', 'এক লক্ষ বিশ হাজার পাঁচশত'],
    ['10000000', 'one crore', 'এক কোটি'],
    [
      '999999999999.00',
      'ninety-nine thousand nine hundred ninety-nine crore ninety-nine lakh ninety-nine thousand nine hundred ninety-nine',
      'নিরানব্বই হাজার নয়শত নিরানব্বই কোটি নিরানব্বই লক্ষ নিরানব্বই হাজার নয়শত নিরানব্বই',
    ],
  ])('spells %s in both languages', (value, en, bn) => {
    expect(moneyInWords(value, 'en')).toEqual({ negative: false, taka: en, paisa: null });
    expect(moneyInWords(value, 'bn').taka).toBe(bn);
  });

  it('says paisa apart and marks a negative amount', () => {
    expect(moneyInWords('-12.5', 'en')).toEqual({
      negative: true,
      taka: 'twelve',
      paisa: 'fifty',
    });
  });
});
