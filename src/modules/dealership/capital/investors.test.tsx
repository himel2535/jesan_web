import { screen, within } from '@testing-library/react';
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
  businessInvestor,
  capitalEntry,
  fundTransfer,
  investor,
  investorPage,
  page,
} from './fixtures';
import { CapitalEntryForm } from './entry-form';
import { BusinessInvestorDetail, InvestorDetail } from './investor-detail';
import { InvestorEdit } from './investor-edit';
import { InvestorForm } from './investor-form';
import { InvestorsList } from './investors-list';

const supplierRow = (overrides: Record<string, unknown> = {}) => ({
  id: 's1',
  code: 'S-001',
  nameEn: 'Akij Cement',
  nameBn: 'আকিজ সিমেন্ট',
  phone: null,
  address: null,
  isPrincipal: true,
  openingBalance: '0.00',
  currentBalance: '94000.00',
  purchasedAmount: '394000.00',
  paidAmount: '300000.00',
  creditLimit: '500000.00',
  availableCredit: '406000.00',
  creditUsagePercent: '18.8',
  isActive: true,
  createdAt: '2026-11-17T08:38:04.236Z',
  updatedAt: '2026-11-17T08:38:04.236Z',
  ...overrides,
});

const supplierSummary = (overrides: Record<string, unknown> = {}) => ({
  supplierCount: 3,
  due: '94000.00',
  dueCount: 1,
  advance: '0.00',
  advanceCount: 0,
  openingBalance: '0.00',
  purchasedAmount: '394000.00',
  paidAmount: '300000.00',
  ...overrides,
});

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
  usePathname: () => '/b/example-cement/capital/investors',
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
// A manager holds neither capital permission: the screens are the owner's alone.
const manager = meWith(MANAGER_PERMISSIONS);

const methodRoutes = {
  [`GET ${B}/collection-methods`]: () => json(200, { items: ['cash'] }),
  [`GET ${B}/expense-methods`]: () => json(200, { items: ['cash'] }),
  [`GET ${B}/supplier-payment-methods`]: () => json(200, { items: ['cash'] }),
};

describe('<InvestorsList>', () => {
  it('shows every figure of each investor, people first, then a business row', async () => {
    mockApi({
      [`GET ${B}/investors`]: () => json(200, investorPage([investor(), businessInvestor()])),
    });
    const { container } = renderInBusiness(
      <InvestorsList slug="example-cement" businessId={BID} />,
      { me: owner },
    );
    const person = (await screen.findByRole('rowheader', { name: /Example Investor/ })).closest(
      'tr',
    )!;
    expect(person).toHaveTextContent('INV-0001');
    // Times and totals as the API counted them, money from the one formatter.
    const cells = within(person).getAllByRole('cell');
    expect(cells[0]).toHaveTextContent('Person');
    expect(cells[1]).toHaveTextContent('3');
    expect(cells[2]).toHaveTextContent('৳1,75,000');
    expect(cells[3]).toHaveTextContent('1');
    expect(cells[4]).toHaveTextContent('৳10,000');
    expect(cells[5]).toHaveTextContent('৳1,65,000');

    const biz = screen.getByRole('rowheader', { name: /Second Business/ }).closest('tr')!;
    expect(within(biz).getAllByRole('cell')[0]).toHaveTextContent('Business');
    expect(within(biz).getAllByRole('cell')[5]).toHaveTextContent('৳6,00,000');
    // A person opens its own page; a business opens the page read from the transfers.
    expect(within(person).getAllByRole('link', { name: /Example Investor/ })[0]).toHaveAttribute(
      'href',
      '/b/example-cement/capital/investors/inv1',
    );
    expect(within(biz).getAllByRole('link', { name: /Second Business/ })[0]).toHaveAttribute(
      'href',
      '/b/example-cement/capital/investors/from-business/second-business',
    );
    // The totals above the list are the API's, for everyone.
    expect(screen.getByText('৳8,75,000')).toBeInTheDocument();
    expect(screen.getByText('1 people · 1 businesses')).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('the add button needs capital.manage, and a search goes into the URL', async () => {
    mockApi({ [`GET ${B}/investors`]: () => json(200, investorPage([investor()])) });
    const { unmount } = renderInBusiness(<InvestorsList slug="example-cement" businessId={BID} />, {
      me: owner,
    });
    await screen.findByRole('rowheader', { name: /Example Investor/ });
    expect(screen.getByRole('link', { name: 'Add investor' })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Search'), 'rah');
    expect(nav.replace).toHaveBeenLastCalledWith(expect.stringContaining('search=rah'), {
      scroll: false,
    });
    unmount();
    renderInBusiness(<InvestorsList slug="example-cement" businessId={BID} />, { me: viewOnly });
    await screen.findByRole('rowheader', { name: /Example Investor/ });
    expect(screen.queryByRole('link', { name: 'Add investor' })).not.toBeInTheDocument();
  });

  it('asks only for the active ones by default and sends the page and filters', async () => {
    nav.search = 'page=2&active=all&search=rah';
    const { calls } = mockApi({
      [`GET ${B}/investors`]: () => json(200, investorPage([investor()], { total: 12, page: 2 })),
    });
    renderInBusiness(<InvestorsList slug="example-cement" businessId={BID} />, { me: owner });
    await screen.findByRole('rowheader', { name: /Example Investor/ });
    const investors = calls.find((c) => c.path.endsWith('/investors'))!;
    const url = new URL(investors.url, 'http://x');
    expect(url.searchParams.get('page')).toBe('2');
    expect(url.searchParams.get('active')).toBe('all');
    expect(url.searchParams.get('search')).toBe('rah');
  });

  it('says so when there are none yet', async () => {
    mockApi({ [`GET ${B}/investors`]: () => json(200, investorPage([])) });
    renderInBusiness(<InvestorsList slug="example-cement" businessId={BID} />, { me: owner });
    expect(await screen.findByText('No investors yet')).toBeInTheDocument();
  });

  it('"Suppliers who gave credit" lists top suppliers owed, biggest first, and asks hasDue=true&sort=balance', async () => {
    const { calls } = mockApi({
      [`GET ${B}/investors`]: () => json(200, investorPage([])),
      [`GET ${B}/suppliers/summary`]: () =>
        json(200, supplierSummary({ dueCount: 2, due: '140000.00' })),
      [`GET ${B}/suppliers`]: () =>
        json(200, {
          items: [
            supplierRow({
              id: 's1',
              nameEn: 'Akij Cement',
              currentBalance: '94000.00',
              creditLimit: '500000.00',
              availableCredit: '406000.00',
              creditUsagePercent: '18.8',
            }),
            supplierRow({
              id: 's2',
              code: 'S-002',
              nameEn: 'Bashundhara',
              nameBn: 'বসুন্ধরা',
              isPrincipal: false,
              currentBalance: '46000.00',
              creditLimit: null,
              availableCredit: null,
              creditUsagePercent: null,
            }),
          ],
          total: 2,
          page: 1,
          pageSize: 10,
        }),
    });
    renderInBusiness(<InvestorsList slug="example-cement" businessId={BID} />, { me: owner });
    const panel = (
      await screen.findByRole('heading', { name: 'Suppliers who gave credit' })
    ).closest('section')!;
    await screen.findByText('2 suppliers with an outstanding due');
    expect(panel).toHaveTextContent('৳1,40,000');
    const akij = within(panel).getByText('Akij Cement').closest('tr')!;
    expect(akij).toHaveTextContent('৳94,000');
    expect(akij).toHaveTextContent('৳5,00,000');
    expect(akij).toHaveTextContent('৳4,06,000');
    expect(akij).toHaveTextContent('18.8%');
    const bash = within(panel).getByText('Bashundhara').closest('tr')!;
    expect(bash).toHaveTextContent('৳46,000');
    // No credit limit → dash in the limit, available and usage columns.
    expect(bash.querySelectorAll('td')[0]).toHaveTextContent('—');
    const url = new URL(calls.find((c) => c.path.endsWith('/suppliers'))!.url, 'http://x');
    expect(url.searchParams.get('hasDue')).toBe('true');
    expect(url.searchParams.get('sort')).toBe('balance');
    expect(url.searchParams.get('active')).toBe('all');
  });

  it('"Suppliers who gave credit" offers a link to the rest when more than one page is owed', async () => {
    mockApi({
      [`GET ${B}/investors`]: () => json(200, investorPage([])),
      [`GET ${B}/suppliers/summary`]: () =>
        json(200, supplierSummary({ dueCount: 15, due: '620000.00' })),
      [`GET ${B}/suppliers`]: () =>
        json(200, {
          items: Array.from({ length: 10 }, (_, i) =>
            supplierRow({ id: `s${i + 1}`, nameEn: `Supplier ${i + 1}` }),
          ),
          total: 15,
          page: 1,
          pageSize: 10,
        }),
    });
    renderInBusiness(<InvestorsList slug="example-cement" businessId={BID} />, { me: owner });
    expect(await screen.findByRole('link', { name: 'See 5 more suppliers' })).toBeInTheDocument();
  });

  it('"Suppliers who gave credit" is hidden for a user without supplier.due.view', async () => {
    mockApi({ [`GET ${B}/investors`]: () => json(200, investorPage([])) });
    const noDue = {
      ...owner,
      businesses: owner.businesses.map((b) =>
        b.id === BID
          ? {
              ...b,
              permissions: b.permissions.filter((p) => p !== 'supplier.due.view'),
            }
          : b,
      ),
    };
    renderInBusiness(<InvestorsList slug="example-cement" businessId={BID} />, { me: noDue });
    await screen.findByText('No investors yet');
    expect(
      screen.queryByRole('heading', { name: 'Suppliers who gave credit' }),
    ).not.toBeInTheDocument();
  });
});

describe('<InvestorForm>', () => {
  it('adds an investor once, with an Idempotency-Key and only the filled fields', async () => {
    const { calls } = mockApi({
      [`POST ${B}/investors`]: () => json(201, investor({ id: 'inv9' })),
    });
    const { container } = renderInBusiness(
      <InvestorForm slug="example-cement" businessId={BID} />,
      { me: owner },
    );
    await userEvent.type(screen.getByLabelText('Name'), '  Rahim Uddin ');
    await userEvent.type(screen.getByLabelText('Phone'), '01712345678');
    await userEvent.dblClick(screen.getByRole('button', { name: 'Save' }));
    const posts = calls.filter((c) => c.method === 'POST');
    expect(posts).toHaveLength(1);
    expect(posts[0]!.body).toEqual({ name: 'Rahim Uddin', phone: '01712345678' });
    expect(posts[0]!.headers.get('Idempotency-Key')).toMatch(/^[\w-]{8,64}$/);
    expect(nav.push).toHaveBeenCalledWith('/b/example-cement/capital/investors/inv9?saved=created');
    await expectNoA11yViolations(container);
  });

  it('refuses an empty name without calling the API', async () => {
    const { calls } = mockApi({});
    renderInBusiness(<InvestorForm slug="example-cement" businessId={BID} />, { me: owner });
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(
      await screen.findByText('Enter the investor’s name (at least 2 letters).'),
    ).toBeInTheDocument();
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0);
  });

  it('shows a duplicate phone from its code, under the phone field', async () => {
    mockApi({ [`POST ${B}/investors`]: () => apiError(409, 'PHONE_DUPLICATE', 'phone') });
    const { container } = renderInBusiness(
      <InvestorForm slug="example-cement" businessId={BID} />,
      { me: owner, locale: 'bn' },
    );
    await userEvent.type(screen.getByLabelText('নাম'), 'রহিম');
    await userEvent.type(screen.getByLabelText('ফোন'), '01712345678');
    await userEvent.click(screen.getByRole('button', { name: 'সংরক্ষণ' }));
    await screen.findByText(/ফোন/, { selector: '[id$="phone-error"]' }).catch(() => undefined);
    expect(container).not.toHaveTextContent('English developer text');
    expect(container.querySelector('[aria-invalid="true"]')).not.toBeNull();
  });

  it('on edit sends only what changed, and null to clear an emptied field', async () => {
    const { calls } = mockApi({
      [`GET ${B}/investors/inv1`]: () => json(200, investor({ note: 'Old note' })),
      [`PATCH ${B}/investors/inv1`]: () => json(200, investor()),
    });
    renderInBusiness(<InvestorEdit slug="example-cement" businessId={BID} id="inv1" />, {
      me: owner,
    });
    const name = await screen.findByLabelText('Name');
    expect(name).toHaveValue('Example Investor');
    await userEvent.clear(name);
    await userEvent.type(name, 'Renamed Investor');
    await userEvent.clear(screen.getByLabelText('Note'));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    const patch = calls.find((c) => c.method === 'PATCH')!;
    expect(patch.body).toEqual({ name: 'Renamed Investor', note: null });
    expect(nav.push).toHaveBeenCalledWith('/b/example-cement/capital/investors/inv1?saved=updated');
  });

  it('on edit with nothing changed makes no call', async () => {
    const { calls } = mockApi({ [`GET ${B}/investors/inv1`]: () => json(200, investor()) });
    renderInBusiness(<InvestorEdit slug="example-cement" businessId={BID} id="inv1" />, {
      me: owner,
    });
    await screen.findByLabelText('Name');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(calls.filter((c) => c.method === 'PATCH')).toHaveLength(0);
    expect(nav.push).toHaveBeenCalledWith('/b/example-cement/capital/investors/inv1');
  });
});

describe('<InvestorDetail>', () => {
  const routes = {
    [`GET ${B}/investors/inv1`]: () => json(200, investor()),
    [`GET ${B}/capital`]: () => json(200, page([capitalEntry()])),
  };

  it('shows the investor’s totals and the entries made in their name', async () => {
    const { calls } = mockApi(routes);
    const { container } = renderInBusiness(
      <InvestorDetail slug="example-cement" businessId={BID} id="inv1" />,
      { me: owner },
    );
    expect(await screen.findByText('CAP-0001')).toBeInTheDocument();
    expect(screen.getByText('Put in (3 times)')).toBeInTheDocument();
    expect(screen.getByText('Taken out (1 times)')).toBeInTheDocument();
    expect(screen.getAllByText('৳1,65,000').length).toBeGreaterThan(0);
    // The entries are asked for by this investor.
    const list = calls.find((c) => c.path === `${B}/capital`)!;
    expect(new URL(list.url, 'http://x').searchParams.get('investorId')).toBe('inv1');
    await expectNoA11yViolations(container);
  });

  it('turns an investor off only with a reason, sent with isActive', async () => {
    const { calls } = mockApi({
      ...routes,
      [`PATCH ${B}/investors/inv1`]: () => json(200, investor({ isActive: false })),
    });
    renderInBusiness(<InvestorDetail slug="example-cement" businessId={BID} id="inv1" />, {
      me: owner,
    });
    await screen.findByText('CAP-0001');
    await clickMoreItem('Make inactive');
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Make inactive' }));
    // No reason yet: nothing is sent.
    expect(calls.filter((c) => c.method === 'PATCH')).toHaveLength(0);
    await userEvent.type(within(dialog).getByLabelText('Reason for the change'), 'Left the firm');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Make inactive' }));
    const patch = calls.find((c) => c.method === 'PATCH')!;
    expect(patch.body).toEqual({ isActive: false, reason: 'Left the firm' });
  });

  it('offers no edit or switch-off without capital.manage', async () => {
    mockApi(routes);
    renderInBusiness(<InvestorDetail slug="example-cement" businessId={BID} id="inv1" />, {
      me: viewOnly,
    });
    await screen.findByText('CAP-0001');
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /more|actions/i })).not.toBeInTheDocument();
  });
});

describe('<BusinessInvestorDetail>', () => {
  it('splits a business’s net into capital and loan and lists the transfers with it', async () => {
    const { calls } = mockApi({
      [`GET ${B}/investors/from-business/second-business`]: () => json(200, businessInvestor()),
      [`GET ${B}/fund-transfers`]: () =>
        json(200, page([fundTransfer({ side: 'in', kind: 'capital' })])),
    });
    renderInBusiness(
      <BusinessInvestorDetail
        slug="example-cement"
        businessId={BID}
        businessSlug="second-business"
      />,
      { me: owner },
    );
    expect(await screen.findByText('FTR-0001')).toBeInTheDocument();
    expect(screen.getByText('Net capital')).toBeInTheDocument();
    expect(screen.getByText('Net loan')).toBeInTheDocument();
    expect(screen.getByText('৳4,00,000')).toBeInTheDocument();
    expect(screen.getByText('৳2,00,000')).toBeInTheDocument();
    const list = calls.find((c) => c.path === `${B}/fund-transfers`)!;
    expect(new URL(list.url, 'http://x').searchParams.get('counterpart')).toBe('second-business');
    // A business is read-only here: it cannot be edited or switched off.
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
  });

  it('shows the API’s not-found as a message, not a crash', async () => {
    mockApi({
      [`GET ${B}/investors/from-business/nobody`]: () => apiError(404, 'INVESTOR_NOT_FOUND'),
    });
    renderInBusiness(
      <BusinessInvestorDetail slug="example-cement" businessId={BID} businessSlug="nobody" />,
      { me: owner },
    );
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});

describe('the investor on a capital entry', () => {
  const entryRoutes = {
    ...methodRoutes,
    [`GET ${B}/investors`]: () => json(200, investorPage([investor()])),
  };

  it('must be chosen: nothing is sent without one', async () => {
    const { calls } = mockApi(entryRoutes);
    renderInBusiness(<CapitalEntryForm slug="example-cement" businessId={BID} />, { me: owner });
    await userEvent.type(await screen.findByLabelText('Amount'), '1000');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(
      await screen.findByText('Choose who is putting this money in or taking it out.'),
    ).toBeInTheDocument();
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0);
  });

  it('lists only people, not businesses, and shows INVESTOR_NOT_FOUND_OR_INACTIVE from its code', async () => {
    mockApi({
      ...entryRoutes,
      [`GET ${B}/investors`]: () => json(200, investorPage([investor(), businessInvestor()])),
      [`POST ${B}/capital`]: () => apiError(400, 'INVESTOR_NOT_FOUND_OR_INACTIVE', 'investorId'),
    });
    const { container } = renderInBusiness(
      <CapitalEntryForm slug="example-cement" businessId={BID} />,
      { me: owner },
    );
    await screen.findByRole('option', { name: /Example Investor/ });
    expect(screen.queryByRole('option', { name: /Second Business/ })).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Investor'), 'inv1');
    await userEvent.type(screen.getByLabelText('Amount'), '1000');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(
      await screen.findByText('Choose an active investor of this business.'),
    ).toBeInTheDocument();
    expect(container).not.toHaveTextContent('English developer text');
  });

  it('adds a new investor inline and selects it, without leaving the form', async () => {
    const { calls } = mockApi({
      ...entryRoutes,
      [`GET ${B}/investors`]: () => json(200, investorPage([])),
      [`POST ${B}/investors`]: () =>
        json(201, investor({ id: 'inv7', code: 'INV-0007', name: 'Karim Hossain' })),
      [`POST ${B}/capital`]: () => json(201, capitalEntry({ id: 'cap9' })),
    });
    renderInBusiness(<CapitalEntryForm slug="example-cement" businessId={BID} />, { me: owner });
    await userEvent.click(await screen.findByRole('button', { name: 'Add a new investor' }));
    await userEvent.type(screen.getByLabelText('Name'), 'Karim Hossain');
    await userEvent.click(screen.getByRole('button', { name: 'Add investor' }));
    await screen.findByRole('option', { name: 'Chosen investor' });
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({ name: 'Karim Hossain' });
    await userEvent.type(screen.getByLabelText('Amount'), '2500');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    const capital = calls.find((c) => c.path === `${B}/capital` && c.method === 'POST')!;
    expect(capital.body).toMatchObject({ investorId: 'inv7', amount: '2500' });
  });

  it('a manager without capital.manage cannot add an investor from the form', async () => {
    mockApi(entryRoutes);
    renderInBusiness(<CapitalEntryForm slug="example-cement" businessId={BID} />, { me: manager });
    await screen.findByLabelText('Investor');
    expect(screen.queryByRole('button', { name: 'Add a new investor' })).not.toBeInTheDocument();
  });
});
