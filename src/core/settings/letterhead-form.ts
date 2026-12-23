import type { Letterhead } from '@/core/print/letterhead';

/** The pad has three numbers; five is room enough and matches the API's limit. */
export const MAX_LETTERHEAD_PHONES = 5;

/** Every line of the head as the form holds it: plain strings, blank for "not set". */
export interface LetterheadForm {
  tradeNameEn: string;
  tradeNameBn: string;
  proprietorEn: string;
  proprietorBn: string;
  taglineEn: string;
  taglineBn: string;
  distributorEn: string;
  distributorBn: string;
  addressEn: string;
  addressBn: string;
  phone0: string;
  phone1: string;
  phone2: string;
  phone3: string;
  phone4: string;
}

const line = (value: string): string | null => (value.trim() === '' ? null : value.trim());

/**
 * The form as the API takes it: blank lines become `null` (the API clears them), and the blank
 * phone boxes drop out so the numbers print without gaps, whichever boxes were filled.
 */
export function letterheadFromForm(form: LetterheadForm): Letterhead {
  return {
    tradeNameEn: line(form.tradeNameEn),
    tradeNameBn: line(form.tradeNameBn),
    proprietorEn: line(form.proprietorEn),
    proprietorBn: line(form.proprietorBn),
    taglineEn: line(form.taglineEn),
    taglineBn: line(form.taglineBn),
    distributorEn: line(form.distributorEn),
    distributorBn: line(form.distributorBn),
    addressEn: line(form.addressEn),
    addressBn: line(form.addressBn),
    phones: [form.phone0, form.phone1, form.phone2, form.phone3, form.phone4]
      .map((phone) => phone.trim())
      .filter((phone) => phone !== ''),
  };
}
