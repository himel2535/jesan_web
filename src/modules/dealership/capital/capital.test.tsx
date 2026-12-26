import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@/core/auth/types';
import {
  MANAGER_PERMISSIONS,
  OWNER_PERMISSIONS,
  business,
  managerMe,
} from '../../../../test/fixtures/me';
import { apiError, json, mockApi, renderInBusiness } from '../../../../test/settings-utils';
import { clickMoreItem, expectNoA11yViolations } from '../../../../test/utils';
import {
  B,
  BID,
  capitalEntry,
  fundPosition,
  fundTransfer,
  interBusiness,
  investor,
  methodTransfer,
  investorPage,
  page,
} from './fixtures';
import { CapitalEntriesList } from './entries-list';
import { CapitalEntryDetail } from './entry-detail';
import { CapitalEntryForm } from './entry-form';
import type { EarlyFund } from './early';
import { FundOverview } from './fund-overview';
import { MethodTransferDetail } from './method-transfer-detail';
import { MethodTransferForm } from './method-transfer-form';
import { MethodTransfersList } from './method-transfers-list';
import { TransferForm } from './transfer-form';
import { TransfersList } from './transfers-list';

const nav = vi.hoisted(() => ({
  search: '',
  replace: vi.fn(),
  push: vi.fn(),
  back: vi.fn(),
  prefetch: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: nav.replace,
    push: nav.push,
    back: nav.back,
    prefetch: nav.prefetch,
    refresh: vi.fn(),
  }),
  usePathname: () => '/b/example-cement/capital',
  useSearchParams: () => new URLSearchParams(nav.search),
}));
beforeEach(() => {
  nav.search = '';
  nav.replace.mockReset();
  nav.push.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

const meWith = (permissions: string[]): Me => ({
  ...managerMe,
  businesses: [business({ permissions })],
});
const owner = meWith(OWNER_PERMISSIONS);
const viewOnly = meWith(['capital.view']);
const manager = meWith(MANAGER_PERMISSIONS);

// The method choices are the business's own lists: the union of the three.
const methodRoutes = {
  [`GET ${B}/collection-methods`]: () => json(200, { items: ['cash', 'bkash'] }),
  [`GET ${B}/expense-methods`]: () => json(200, { items: ['cash', 'bank'] }),
  [`GET ${B}/supplier-payment-methods`]: () => json(200, { items: ['bank', 'cheque'] }),
  // Every capital entry names an investor, picked from the business's own.
  [`GET ${B}/investors`]: () => json(200, investorPage([investor()])),
};

describe('<CapitalEntryForm>', () => {
  it('sends once with an Idempotency-Key; the method list is the union of the three', async () => {
    const { calls } = mockApi({
      ...methodRoutes,
      [`POST ${B}/capital`]: () => json(201, capitalEntry({ id: 'cap9' })),
    });
    const { container } = renderInBusiness(
      <CapitalEntryForm slug="example-cement" businessId={BID} />,
      { me: owner },
    );
    const method = await screen.findByLabelText('Method');
    await screen.findByRole('option', { name: /Cheque/i });
    expect(Array.from((method as HTMLSelectElement).options).map((o) => o.value)).toEqual([
      'cash',
      'bkash',
      'bank',
      'cheque',
    ]);
    await screen.findByRole('option', { name: /Example Investor/ });
    await userEvent.selectOptions(screen.getByLabelText('Investor'), 'inv1');
    await userEvent.type(screen.getByLabelText('Amount'), '500000');
    await userEvent.dblClick(screen.getByRole('button', { name: 'Save' }));
    const posts = calls.filter((c) => c.method === 'POST');
    expect(posts).toHaveLength(1);
    expect(posts[0]!.body).toMatchObject({
      investorId: 'inv1',
      kind: 'investment',
      method: 'cash',
      amount: '500000',
    });
    expect(posts[0]!.headers.get('Idempotency-Key')).toMatch(/^[\w-]{8,64}$/);
    expect(nav.push).toHaveBeenCalledWith('/b/example-cement/capital/entries/cap9?saved=created');
    await expectNoA11yViolations(container);
  });

  it('refuses zero money without calling the API', async () => {
    const { calls } = mockApi(methodRoutes);
    renderInBusiness(<CapitalEntryForm slug="example-cement" businessId={BID} />, { me: owner });
    await userEvent.type(await screen.findByLabelText('Amount'), '0');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(
      await screen.findByText('Enter a whole Taka amount above zero, like 500000 (no paisa).'),
    ).toBeInTheDocument();
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0);
  });

  it('FUND_INSUFFICIENT is shown from its code, in Bengali, never the API text', async () => {
    mockApi({
      ...methodRoutes,
      [`POST ${B}/capital`]: () => apiError(409, 'FUND_INSUFFICIENT'),
    });
    const { container } = renderInBusiness(
      <CapitalEntryForm slug="example-cement" businessId={BID} />,
      { me: owner, locale: 'bn' },
    );
    await screen.findByRole('option', { name: /Example Investor/ });
    await userEvent.selectOptions(screen.getByLabelText('ইনভেস্টর'), 'inv1');
    await userEvent.type(await screen.findByLabelText('টাকা'), '5000');
    await userEvent.click(screen.getByRole('button', { name: 'সংরক্ষণ' }));
    await screen.findByRole('alert');
    expect(container).not.toHaveTextContent('English developer text');
  });
});

describe('<CapitalEntriesList>', () => {
  it('rows with code, method and money; the new button needs capital.manage', async () => {
    mockApi({
      ...methodRoutes,
      [`GET ${B}/capital`]: () => json(200, page([capitalEntry()])),
    });
    const { unmount } = renderInBusiness(
      <CapitalEntriesList slug="example-cement" businessId={BID} />,
      { me: owner },
    );
    const row = (await screen.findByRole('rowheader', { name: 'CAP-0001' })).closest('tr')!;
    expect(row).toHaveTextContent('৳5,00,000');
    expect(screen.getByRole('link', { name: 'Record capital' })).toBeInTheDocument();
    unmount();
    renderInBusiness(<CapitalEntriesList slug="example-cement" businessId={BID} />, {
      me: viewOnly,
    });
    await screen.findByRole('rowheader', { name: 'CAP-0001' });
    expect(screen.queryByRole('link', { name: 'Record capital' })).not.toBeInTheDocument();
  });

  it('a kind filter goes into the URL', async () => {
    mockApi({
      ...methodRoutes,
      [`GET ${B}/capital`]: () => json(200, page([capitalEntry()])),
    });
    renderInBusiness(<CapitalEntriesList slug="example-cement" businessId={BID} />, {
      me: owner,
    });
    await screen.findByRole('rowheader', { name: 'CAP-0001' });
    await userEvent.selectOptions(screen.getByLabelText('Type'), 'withdrawal');
    expect(nav.replace).toHaveBeenLastCalledWith(expect.stringContaining('kind=withdrawal'), {
      scroll: false,
    });
  });
});

describe('<CapitalEntryDetail>', () => {
  it('voids with a reason, sent as the reason only', async () => {
    const { calls } = mockApi({
      ...methodRoutes,
      [`GET ${B}/capital/cap1`]: () => json(200, capitalEntry()),
      [`POST ${B}/capital/cap1/void`]: () =>
        json(200, capitalEntry({ status: 'void', voidReason: 'Typed twice' })),
    });
    renderInBusiness(<CapitalEntryDetail slug="example-cement" businessId={BID} id="cap1" />, {
      me: owner,
    });
    await screen.findAllByText('CAP-0001', { exact: false });
    await clickMoreItem('Void');
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Reason for the change'), 'Typed twice');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Void the entry' }));
    const post = calls.find((c) => c.method === 'POST')!;
    expect(post.path).toBe(`${B}/capital/cap1/void`);
    expect(post.body).toEqual({ reason: 'Typed twice' });
  });

  it('no void action without capital.manage', async () => {
    mockApi({
      ...methodRoutes,
      [`GET ${B}/capital/cap1`]: () => json(200, capitalEntry()),
    });
    renderInBusiness(<CapitalEntryDetail slug="example-cement" businessId={BID} id="cap1" />, {
      me: viewOnly,
    });
    await screen.findAllByText('CAP-0001', { exact: false });
    expect(screen.queryByRole('button', { name: /more|actions/i })).not.toBeInTheDocument();
  });
});

describe('transfers between businesses', () => {
  it('the list shows who the money went to and which way', async () => {
    mockApi({
      ...methodRoutes,
      [`GET ${B}/fund-transfers`]: () => json(200, page([fundTransfer()])),
    });
    renderInBusiness(<TransfersList slug="example-cement" businessId={BID} />, { me: owner });
    const row = (await screen.findByRole('rowheader', { name: 'FTR-0001' })).closest('tr')!;
    expect(row).toHaveTextContent('Second Business');
    expect(row).toHaveTextContent('৳1,00,000');
  });

  it('with no other business the form says so instead of an empty select', async () => {
    mockApi({
      ...methodRoutes,
      [`GET ${B}/fund/inter-business`]: () => json(200, interBusiness()),
    });
    renderInBusiness(<TransferForm slug="example-cement" businessId={BID} />, { me: owner });
    expect(await screen.findByText('No other business to send to')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  });
});

describe('moves between methods', () => {
  const positionRoute = {
    [`GET ${B}/fund/position`]: () => json(200, fundPosition()),
  };

  it('the form starts from the pocket that holds money, shows what it holds, and sends once', async () => {
    const { calls } = mockApi({
      ...methodRoutes,
      ...positionRoute,
      [`POST ${B}/method-transfers`]: () => json(201, methodTransfer({ id: 'mt9' })),
    });
    const { container } = renderInBusiness(
      <MethodTransferForm slug="example-cement" businessId={BID} />,
      { me: owner },
    );
    const from = await screen.findByLabelText('Move from');
    await screen.findByText('This method holds ৳4,20,000 now.');
    expect((from as HTMLSelectElement).value).toBe('bank');
    expect((screen.getByLabelText('Move to') as HTMLSelectElement).value).not.toBe('bank');
    await userEvent.selectOptions(screen.getByLabelText('Move to'), 'cash');
    await userEvent.type(screen.getByLabelText('Amount'), '200000');
    await userEvent.dblClick(screen.getByRole('button', { name: 'Move the money' }));
    const posts = calls.filter((c) => c.method === 'POST');
    expect(posts).toHaveLength(1);
    expect(posts[0]!.body).toMatchObject({
      fromMethod: 'bank',
      toMethod: 'cash',
      amount: '200000',
    });
    expect(posts[0]!.headers.get('Idempotency-Key')).toMatch(/^[\w-]{8,64}$/);
    expect(nav.push).toHaveBeenCalledWith(
      '/b/example-cement/capital/method-transfers/mt9?saved=created',
    );
    await expectNoA11yViolations(container);
  });

  it('refuses zero money without calling the API', async () => {
    const { calls } = mockApi({ ...methodRoutes, ...positionRoute });
    renderInBusiness(<MethodTransferForm slug="example-cement" businessId={BID} />, {
      me: owner,
    });
    await userEvent.type(await screen.findByLabelText('Amount'), '0');
    await userEvent.click(screen.getByRole('button', { name: 'Move the money' }));
    expect(
      await screen.findByText('Enter a whole Taka amount above zero, like 500000 (no paisa).'),
    ).toBeInTheDocument();
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0);
  });

  it('FUND_INSUFFICIENT names the empty pocket, from the code, never the API text', async () => {
    mockApi({
      ...methodRoutes,
      ...positionRoute,
      [`POST ${B}/method-transfers`]: () =>
        json(409, {
          statusCode: 409,
          message: 'English developer text that the UI must not show',
          code: 'FUND_INSUFFICIENT',
          details: { method: 'bank' },
        }),
    });
    const { container } = renderInBusiness(
      <MethodTransferForm slug="example-cement" businessId={BID} />,
      { me: owner },
    );
    await userEvent.type(await screen.findByLabelText('Amount'), '999999');
    await userEvent.click(screen.getByRole('button', { name: 'Move the money' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('There is not enough money in Bank transfer for this.');
    expect(container).not.toHaveTextContent('English developer text');
  });

  it('the list shows the route and amount; the new button needs capital.manage', async () => {
    mockApi({
      ...methodRoutes,
      [`GET ${B}/method-transfers`]: () => json(200, page([methodTransfer()])),
    });
    const { unmount } = renderInBusiness(
      <MethodTransfersList slug="example-cement" businessId={BID} />,
      { me: owner },
    );
    const row = (await screen.findByRole('rowheader', { name: 'MTR-0001' })).closest('tr')!;
    expect(row).toHaveTextContent('Bank transfer');
    expect(row).toHaveTextContent('Cash');
    expect(row).toHaveTextContent('৳2,00,000');
    expect(screen.getByRole('link', { name: 'Move money' })).toBeInTheDocument();
    unmount();
    renderInBusiness(<MethodTransfersList slug="example-cement" businessId={BID} />, {
      me: viewOnly,
    });
    await screen.findByRole('rowheader', { name: 'MTR-0001' });
    expect(screen.queryByRole('link', { name: 'Move money' })).not.toBeInTheDocument();
  });

  it('voids with a reason, sent as the reason only', async () => {
    const { calls } = mockApi({
      ...methodRoutes,
      [`GET ${B}/method-transfers/mt1`]: () => json(200, methodTransfer()),
      [`POST ${B}/method-transfers/mt1/void`]: () =>
        json(200, methodTransfer({ status: 'void', voidReason: 'Wrong day' })),
    });
    renderInBusiness(<MethodTransferDetail slug="example-cement" businessId={BID} id="mt1" />, {
      me: owner,
    });
    await screen.findAllByText('MTR-0001', { exact: false });
    await clickMoreItem('Void');
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Reason for the change'), 'Wrong day');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Void the move' }));
    const post = calls.find((c) => c.method === 'POST')!;
    expect(post.path).toBe(`${B}/method-transfers/mt1/void`);
    expect(post.body).toEqual({ reason: 'Wrong day' });
  });

  it('the overview shows what each method can spend and links to the move form', async () => {
    mockApi({
      ...methodRoutes,
      ...positionRoute,
      [`GET ${B}/fund/inter-business`]: () => json(200, interBusiness()),
    });
    renderInBusiness(<FundOverview slug="example-cement" businessId={BID} />, { me: owner });
    await screen.findByText('Can spend now');
    const bank = (await screen.findByRole('rowheader', { name: 'Bank transfer' })).closest('tr')!;
    expect(bank).toHaveTextContent('৳4,20,000');
    expect(screen.getByRole('link', { name: 'Move money between methods' })).toHaveAttribute(
      'href',
      '/b/example-cement/capital/method-transfers/new',
    );
  });
});

describe('<FundOverview>', () => {
  const routes = {
    ...methodRoutes,
    [`GET ${B}/fund/inter-business`]: () => json(200, interBusiness()),
  };

  it('shows the API numbers as they are; a loss reads as lost', async () => {
    mockApi({ ...routes, [`GET ${B}/fund/position`]: () => json(200, fundPosition()) });
    const { container } = renderInBusiness(
      <FundOverview slug="example-cement" businessId={BID} />,
      {
        me: owner,
      },
    );
    expect(await screen.findByText('Lost so far')).toBeInTheDocument();
    expect(screen.getAllByText('৳4,20,000').length).toBeGreaterThan(0);
    await expectNoA11yViolations(container);
  });

  it('the slow profit check runs only when asked', async () => {
    const { calls } = mockApi({
      ...routes,
      [`GET ${B}/fund/position`]: (call) =>
        json(
          200,
          fundPosition(
            new URL(call.url, 'http://x').searchParams.get('check') === 'true'
              ? {
                  profitCheck: {
                    netProfit: '1000.00',
                    manualNet: '0.00',
                    customerOpeningBalances: '0.00',
                    supplierOpeningBalances: '0.00',
                    openingMonthsCreditSales: '0.00',
                    expectedRetained: '1000.00',
                    retained: '1000.00',
                    difference: '0.00',
                    balanced: true,
                  },
                }
              : {},
          ),
        ),
    });
    renderInBusiness(<FundOverview slug="example-cement" businessId={BID} />, { me: owner });
    await screen.findByText('Lost so far');
    expect(calls.some((c) => c.url.includes('check=true'))).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Run the check' }));
    expect(await screen.findByText('The figures agree.')).toBeInTheDocument();
  });

  it('lists the bank loan and the drawn CC/OD limit among what the business owes', async () => {
    const liabilities = {
      ...fundPosition().liabilities,
      bankLoan: '250000.00',
      bankOverdraft: '40000.00',
      total: '310000.00',
    };
    mockApi({
      ...routes,
      [`GET ${B}/fund/position`]: () =>
        json(
          200,
          fundPosition({
            liabilities,
            bankOverdraftDetail: { limit: '500000.00', drawn: '40000.00', available: '460000.00' },
          }),
        ),
    });
    renderInBusiness(<FundOverview slug="example-cement" businessId={BID} />, { me: owner });
    const row = (await screen.findByText('Bank and other loans')).parentElement!;
    await vi.waitFor(() => expect(row).toHaveTextContent('৳2,50,000'));
    const drawn = screen.getByText('Drawn on bank CC/OD limits').parentElement!;
    expect(drawn).toHaveTextContent('৳40,000');
    expect(drawn).toHaveTextContent('Limit ৳5,00,000');
    expect(drawn).toHaveTextContent('Drawn ৳40,000');
  });

  it('shows no CC/OD note when no account has a limit', async () => {
    mockApi({
      ...routes,
      [`GET ${B}/fund/position`]: () => json(200, fundPosition({ bankOverdraftDetail: null })),
    });
    renderInBusiness(<FundOverview slug="example-cement" businessId={BID} />, { me: owner });
    const drawn = (await screen.findByText('Drawn on bank CC/OD limits')).parentElement!;
    expect(drawn).not.toHaveTextContent('Limit');
  });

  it('"Where the money came from" totals every source and matches total assets', async () => {
    mockApi({
      ...routes,
      [`GET ${B}/fund/position`]: () =>
        json(
          200,
          fundPosition({
            capital: {
              invested: '300000.00',
              withdrawn: '0.00',
              transferredIn: '0.00',
              transferredOut: '0.00',
              net: '300000.00',
            },
            retained: '50000.00',
            liabilities: {
              supplierPayable: '80000.00',
              customerAdvance: '15000.00',
              interBusinessPayable: '5000.00',
              bankLoan: '100000.00',
              bankOverdraft: '20000.00',
              total: '220000.00',
            },
            // Sources of funds = Equity 350000 + Liabilities 220000 = Assets 570000.
            assets: {
              fund: '400000.00',
              stock: '120000.00',
              customerReceivable: '50000.00',
              supplierAdvance: '0.00',
              interBusinessReceivable: '0.00',
              total: '570000.00',
            },
            netWorth: '350000.00',
          }),
        ),
    });
    renderInBusiness(<FundOverview slug="example-cement" businessId={BID} />, { me: owner });
    const panel = (
      await screen.findByRole('heading', { name: 'Where the money came from' })
    ).closest('section')!;
    expect(panel).toHaveTextContent('Own funds');
    expect(panel).toHaveTextContent('Borrowed funds');
    const owners = within(panel).getByText('Owner’s capital invested').parentElement!;
    await vi.waitFor(() => expect(owners).toHaveTextContent('৳3,00,000'));
    const kept = within(panel).getByText('Earnings kept in the business').parentElement!;
    expect(kept).toHaveTextContent('৳50,000');
    const credit = within(panel).getByText('Supplier credit (trade credit)').parentElement!;
    expect(credit).toHaveTextContent('৳80,000');
    const total = within(panel).getByText('Total funds the business is using').parentElement!;
    expect(total).toHaveTextContent('৳5,70,000');
  });

  it('"Where the money came from" shows a loss carried with a minus and still sums to assets', async () => {
    mockApi({
      ...routes,
      [`GET ${B}/fund/position`]: () =>
        json(
          200,
          fundPosition({
            // Default fixture already has retained -10000; assets.total 510000 equals
            // capital.net 500000 − 10000 + liabilities.total 20000.
            retained: '-10000.00',
          }),
        ),
    });
    renderInBusiness(<FundOverview slug="example-cement" businessId={BID} />, { me: owner });
    const panel = (
      await screen.findByRole('heading', { name: 'Where the money came from' })
    ).closest('section')!;
    const kept = within(panel).getByText('Earnings kept in the business').parentElement!;
    await vi.waitFor(() => expect(kept).toHaveTextContent('-৳10,000'));
    const total = within(panel).getByText('Total funds the business is using').parentElement!;
    expect(total).toHaveTextContent('৳5,10,000');
  });

  it('asks for the position and the loans side by side, and nothing else', async () => {
    let send: (r: Response) => void = () => {};
    const { calls } = mockApi({
      ...routes,
      [`GET ${B}/fund/position`]: () => new Promise<Response>((r) => (send = r)),
    });
    renderInBusiness(<FundOverview slug="example-cement" businessId={BID} />, { me: owner });
    // The loans are there while the position is still on its way.
    expect(await screen.findByText('No loans between businesses yet.')).toBeInTheDocument();
    // So is the position's frame: every card and label, no figure, and no switch to press yet.
    const card = screen.getByRole('region', { name: 'Fund control' });
    expect(card).not.toHaveTextContent('৳');
    expect(within(card).getByRole('button')).toBeDisabled();
    const labels = () => screen.getAllByRole('term').map((term) => term.textContent);
    const frame = labels();
    expect(frame.length).toBeGreaterThan(10);
    await act(async () => send(json(200, fundPosition())));
    await vi.waitFor(() => expect(card).toHaveTextContent('৳4,20,000'));
    // Line for line the same panels, so nothing moved.
    expect(labels()).toEqual(frame);
    const asked = calls.map((c) => c.path).filter((path) => path.includes('/fund/'));
    expect(asked.sort()).toEqual([`${B}/fund/inter-business`, `${B}/fund/position`]);
  });

  describe('with what the server asked for while sending the page', () => {
    const page = (early: EarlyFund) => (
      <FundOverview slug="example-cement" businessId={BID} early={early} />
    );
    const sent = (early: Partial<EarlyFund> = {}): EarlyFund => ({
      settings: { fundControl: 'block', fundBalance: '5000.00' },
      position: Promise.resolve(fundPosition({ fundControl: 'block' })),
      interBusiness: Promise.resolve(interBusiness()),
      ...early,
    });
    const card = () => screen.findByRole('region', { name: 'Fund control' });

    it('says on or off at once; the switch waits for the position', async () => {
      mockApi(routes);
      renderInBusiness(page(sent({ position: new Promise(() => {}) })), { me: owner });
      expect(await card()).toHaveTextContent('৳5,000');
      expect(within(await card()).getByRole('button', { name: 'Turn off' })).toBeDisabled();
    });

    it('says neither on nor off while nobody knows', async () => {
      mockApi(routes);
      const waiting = { settings: null, position: new Promise<null>(() => {}) };
      renderInBusiness(page(sent(waiting)), { me: owner });
      expect(await card()).not.toHaveTextContent('Off');
      expect((await card()).querySelector('p:last-of-type [aria-hidden]')).not.toBeNull();
      expect(within(await card()).getByRole('button')).toBeDisabled();
    });

    it('shows the figures without the browser asking again', async () => {
      const { calls } = mockApi(routes);
      renderInBusiness(page(sent()), { me: owner });
      expect(await screen.findByText('Lost so far')).toBeInTheDocument();
      expect(await screen.findByText('No loans between businesses yet.')).toBeInTheDocument();
      expect(calls.filter((c) => c.path.includes('/fund/'))).toEqual([]);
    });

    it('the browser asks itself when the server got no answer', async () => {
      const { calls } = mockApi({
        ...routes,
        [`GET ${B}/fund/position`]: () => json(200, fundPosition()),
      });
      const nothing = { settings: null, position: Promise.resolve(null) };
      renderInBusiness(page(sent({ ...nothing, interBusiness: Promise.resolve(null) })), {
        me: owner,
      });
      expect(await screen.findByText('Lost so far')).toBeInTheDocument();
      const asked = calls.map((c) => c.path).filter((path) => path.includes('/fund/'));
      expect(asked.sort()).toEqual([`${B}/fund/inter-business`, `${B}/fund/position`]);
    });

    it('coming back to the page does not bring back its old answers', async () => {
      mockApi({
        ...routes,
        [`GET ${B}/fund/position`]: () => json(200, fundPosition({ fundControl: 'off' })),
      });
      const early = sent();
      const first = renderInBusiness(page(early), { me: owner });
      const enabled = (name: string) =>
        vi.waitFor(() => expect(screen.getByRole('button', { name })).toBeEnabled());
      await enabled('Turn off');
      first.unmount();
      // Turned off elsewhere meanwhile; the same page object is shown again.
      renderInBusiness(page(early), { me: owner });
      expect(await card()).not.toHaveTextContent('On:');
      await enabled('Turn on');
      expect(await card()).not.toHaveTextContent('On:');
    });
  });

  it('after the switch the card follows its answer, before the refresh is back', async () => {
    let reads = 0;
    mockApi({
      ...routes,
      [`GET ${B}/fund/position`]: () =>
        reads++ ? new Promise<Response>(() => {}) : json(200, fundPosition()),
      [`PATCH ${B}/fund/settings`]: () =>
        json(200, { fundControl: 'block', fundBalance: '420000.00' }),
    });
    renderInBusiness(<FundOverview slug="example-cement" businessId={BID} />, { me: owner });
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Turn on' })).toBeEnabled());
    await userEvent.click(screen.getByRole('button', { name: 'Turn on' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Turn on' }));
    const card = screen.getByRole('region', { name: 'Fund control', hidden: true });
    await vi.waitFor(() => expect(card).toHaveTextContent('On:'));
    expect(reads).toBe(2);
  });

  it('turning fund control on asks first, then PATCHes only fundControl', async () => {
    let fundControl: 'off' | 'block' = 'off';
    const { calls } = mockApi({
      ...routes,
      [`GET ${B}/fund/position`]: () => json(200, fundPosition({ fundControl })),
      [`PATCH ${B}/fund/settings`]: () => {
        fundControl = 'block';
        return json(200, { fundControl, fundBalance: '420000.00' });
      },
    });
    renderInBusiness(<FundOverview slug="example-cement" businessId={BID} />, { me: owner });
    await userEvent.click(await screen.findByRole('button', { name: 'Turn on' }));
    expect(calls.filter((c) => c.method === 'PATCH')).toHaveLength(0);
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Turn on' }));
    expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({ fundControl: 'block' });
    // The card follows the position, asked for again.
    expect(await screen.findByRole('button', { name: 'Turn off' })).toBeInTheDocument();
  });

  it('a user without capital.manage sees the state but no switch', async () => {
    mockApi({ ...routes, [`GET ${B}/fund/position`]: () => json(200, fundPosition()) });
    renderInBusiness(<FundOverview slug="example-cement" businessId={BID} />, { me: viewOnly });
    await screen.findByText('Fund control');
    expect(screen.queryByRole('button', { name: 'Turn on' })).not.toBeInTheDocument();
  });
});

describe('access', () => {
  it('a manager has neither capital permission', () => {
    expect(manager.businesses[0]!.permissions).not.toContain('capital.view');
  });
});
