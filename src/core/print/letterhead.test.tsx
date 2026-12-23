import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { OWNER_PERMISSIONS, business, managerMe } from '../../../test/fixtures/me';
import { json, mockApi, renderInBusiness } from '../../../test/settings-utils';
import { expectNoA11yViolations } from '../../../test/utils';
import { LetterheadSection } from '@/core/settings/letterhead-section';
import { letterheadFromForm } from '@/core/settings/letterhead-form';
import { PrintDocument } from '@/core/ui/print-document';
import { ToastProvider } from '@/core/ui/toast';
import { letterheadLines, type Letterhead } from './letterhead';
import type { Me } from '@/core/auth/types';

const BID = business().id;
const PATH = `GET /b/example-cement/settings/letterhead`;
const PUT = `PUT /b/example-cement/settings/letterhead`;

const HEAD: Letterhead = {
  tradeNameEn: 'M/S Example Enterprise',
  tradeNameBn: 'এম/এস এক্সাম্পল এন্টারপ্রাইজ',
  proprietorEn: 'Proprietor: A. Proprietor',
  proprietorBn: 'স্বত্বাধিকারী: এ. প্রোপ্রাইটর',
  taglineEn: 'All Kind of Rod WholeSaler',
  taglineBn: 'সব ধরনের রডের পাইকারি বিক্রেতা',
  distributorEn: 'Exclusive Distributor: Example Cement Co. LTD.',
  distributorBn: 'এক্সক্লুসিভ ডিস্ট্রিবিউটর: এক্সাম্পল সিমেন্ট কোং লিঃ',
  addressEn: '1/1, Example Ferry Ghat, Example Town',
  addressBn: '১/১, এক্সাম্পল ফেরিঘাট, এক্সাম্পল টাউন',
  phones: ['01700000000', '01800000000'],
};

const EMPTY: Letterhead = {
  tradeNameEn: null,
  tradeNameBn: null,
  proprietorEn: null,
  proprietorBn: null,
  taglineEn: null,
  taglineBn: null,
  distributorEn: null,
  distributorBn: null,
  addressEn: null,
  addressBn: null,
  phones: [],
};

const owner: Me = { ...managerMe, businesses: [business({ permissions: OWNER_PERMISSIONS })] };

const sheet = (me: Me = owner, locale: 'en' | 'bn' = 'en') =>
  renderInBusiness(
    <PrintDocument documentTitle="Invoice" number="DEL-0001" backHref="/x" backLabel="Back">
      <p>body</p>
    </PrintDocument>,
    { me, locale },
  );

describe('letterheadLines', () => {
  it('takes the reader’s language, and falls back to the other when one side is unset', () => {
    expect(letterheadLines(HEAD, 'bn').tradeName).toBe('এম/এস এক্সাম্পল এন্টারপ্রাইজ');
    expect(letterheadLines(HEAD, 'en').tradeName).toBe('M/S Example Enterprise');
    const englishOnly = { ...HEAD, tradeNameBn: null };
    expect(letterheadLines(englishOnly, 'bn').tradeName).toBe('M/S Example Enterprise');
  });

  it('says there is nothing to print when the business has set nothing', () => {
    expect(letterheadLines(EMPTY, 'en').any).toBe(false);
    expect(letterheadLines(undefined, 'en').any).toBe(false);
    expect(letterheadLines({ ...EMPTY, phones: ['01700000000'] }, 'en').any).toBe(true);
  });
});

describe('the printed head', () => {
  it('prints the business’s own lines, in the order of its pad', async () => {
    mockApi({ [PATH]: () => json(200, HEAD) });
    const { container } = sheet();

    expect(await screen.findByText('M/S Example Enterprise')).toBeInTheDocument();
    expect(screen.getByText('Proprietor: A. Proprietor')).toBeInTheDocument();
    expect(screen.getByText('All Kind of Rod WholeSaler')).toBeInTheDocument();
    expect(screen.getByText('Exclusive Distributor: Example Cement Co. LTD.')).toBeInTheDocument();
    // Address and numbers share the one hairline-ruled line, as on the pad.
    expect(
      screen.getByText('1/1, Example Ferry Ghat, Example Town · 01700000000 · 01800000000'),
    ).toBeInTheDocument();
    // The document's own name and number sit below the head, where the pad leaves SL No. blank.
    expect(screen.getByRole('heading', { name: 'Invoice' })).toBeInTheDocument();
    expect(screen.getByText('DEL-0001')).toBeInTheDocument();

    await expectNoA11yViolations(container);
  });

  it('prints the Bangla lines for a Bangla reader', async () => {
    mockApi({ [PATH]: () => json(200, HEAD) });
    sheet(owner, 'bn');
    expect(await screen.findByText('এম/এস এক্সাম্পল এন্টারপ্রাইজ')).toBeInTheDocument();
    expect(screen.queryByText('M/S Example Enterprise')).not.toBeInTheDocument();
  });

  it('falls back to the business’s own name when no letterhead is set', async () => {
    mockApi({ [PATH]: () => json(200, EMPTY) });
    sheet();
    expect(await screen.findByText('Example Cement')).toBeInTheDocument();
  });

  it('each business prints its own head: the sheet asks for this business’s', async () => {
    const { calls } = mockApi({ [PATH]: () => json(200, HEAD) });
    sheet();
    await screen.findByText('M/S Example Enterprise');
    expect(calls.map((call) => call.path)).toContain('/b/example-cement/settings/letterhead');
  });
});

describe('letterheadFromForm', () => {
  it('clears a blank line and drops the blank phone boxes, keeping the order', () => {
    const saved = letterheadFromForm({
      tradeNameEn: '  M/S Example  ',
      tradeNameBn: '',
      proprietorEn: '',
      proprietorBn: '',
      taglineEn: '',
      taglineBn: '',
      distributorEn: '',
      distributorBn: '',
      addressEn: '',
      addressBn: '',
      phone0: '01700000000',
      phone1: '   ',
      phone2: '01800000000',
      phone3: '',
      phone4: '',
    });
    expect(saved.tradeNameEn).toBe('M/S Example');
    expect(saved.tradeNameBn).toBeNull();
    expect(saved.phones).toEqual(['01700000000', '01800000000']);
  });
});

describe('<LetterheadSection>', () => {
  const render = () =>
    renderInBusiness(
      <ToastProvider>
        <LetterheadSection slug="example-cement" businessId={BID} />
      </ToastProvider>,
      { me: owner },
    );

  it('shows what is saved and sends the whole head back on save', async () => {
    const { calls } = mockApi({
      [PATH]: () => json(200, HEAD),
      [PUT]: () => json(200, { ...HEAD, taglineEn: 'All Kind of Rod' }),
    });
    const { container } = render();

    const tradeName = await screen.findByLabelText('Printed name (English)');
    expect(tradeName).toHaveValue('M/S Example Enterprise');
    expect(screen.getByLabelText('Number 1')).toHaveValue('01700000000');

    await userEvent.clear(screen.getByLabelText('What the business deals in (English)'));
    await userEvent.type(
      screen.getByLabelText('What the business deals in (English)'),
      'All Kind of Rod',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    const put = calls.find((call) => call.method === 'PUT');
    expect(put?.path).toBe('/b/example-cement/settings/letterhead');
    expect(put?.body).toMatchObject({
      tradeNameEn: 'M/S Example Enterprise',
      taglineEn: 'All Kind of Rod',
      phones: ['01700000000', '01800000000'],
    });
    expect(await screen.findByText('Letterhead saved')).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('puts a field error from the API under its own field', async () => {
    mockApi({
      [PATH]: () => json(200, HEAD),
      [PUT]: () =>
        json(400, {
          statusCode: 400,
          message: 'Validation failed',
          code: 'VALIDATION_FAILED',
          errors: [{ field: 'tradeNameEn', code: 'TRADE_NAME_EN_TOO_LONG', message: 'too long' }],
        }),
    });
    render();
    await screen.findByLabelText('Printed name (English)');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    const field = await screen.findByLabelText('Printed name (English)');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    // The message is tied to the field for a screen reader, and nothing shouts above the form.
    expect(field).toHaveAttribute('aria-describedby', expect.stringContaining('-error'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows an error above the form when the API refuses the whole call', async () => {
    mockApi({
      [PATH]: () => json(200, HEAD),
      [PUT]: () => json(403, { statusCode: 403, message: 'Access denied', code: 'ACCESS_DENIED' }),
    });
    render();
    await screen.findByLabelText('Printed name (English)');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('offers a way back to what is saved', async () => {
    mockApi({ [PATH]: () => json(200, HEAD) });
    render();
    const tradeName = await screen.findByLabelText('Printed name (English)');
    await userEvent.clear(tradeName);
    await userEvent.type(tradeName, 'Changed');
    await userEvent.click(screen.getByRole('button', { name: 'Undo changes' }));
    expect(screen.getByLabelText('Printed name (English)')).toHaveValue('M/S Example Enterprise');
  });
});
