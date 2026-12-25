import { describe, expect, it } from 'vitest';
import { renderWithIntl } from '../../../test/utils';
import { MoneyInWords } from './money-in-words';

const said = (value: string, locale: 'en' | 'bn') =>
  renderWithIntl(<MoneyInWords value={value} />, { locale }).container.textContent;

describe('<MoneyInWords>', () => {
  it.each([
    ['25000000', '2 crore 50 lakh taka', '২ কোটি ৫০ লাখ টাকা'],
    ['25075430', '2 crore 50 lakh 75 thousand 430 taka', '২ কোটি ৫০ লাখ ৭৫ হাজার ৪৩০ টাকা'],
    ['12000.50', '12 thousand 0.50 taka', '১২ হাজার ০.৫০ টাকা'],
    ['-250000', 'Minus 2 lakh 50 thousand taka', 'ঋণাত্মক ২ লাখ ৫০ হাজার টাকা'],
    ['999', '', ''],
    ['', '', ''],
  ])('says %j in both languages', (value, en, bn) => {
    expect(said(value, 'en')).toBe(en);
    expect(said(value, 'bn')).toBe(bn);
  });
});
