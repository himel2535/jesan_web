import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@/core/auth/types';
import { business, managerMe } from '../../../../../test/fixtures/me';
import { apiError, json, mockApi, renderInBusiness } from '../../../../../test/settings-utils';
import { expectNoA11yViolations } from '../../../../../test/utils';
import { CustomerTotals } from '../customers/customer-totals';
import type { Customer, CustomerSummary, SrMonth } from '../types';
import { SalesmanView } from './salesman-view';
import { SalesmenCards } from './salesmen-cards';

const nav = vi.hoisted(() => ({ search: '', replace: vi.fn(), push: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: nav.replace,
    push: nav.push,
    back: vi.fn(),
    prefetch: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => '/b/example-cement/customers/salesmen/u3',
  useSearchParams: () => new URLSearchParams(nav.search),
}));
beforeEach(() => {
  nav.search = '';
  nav.replace.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

const BID = 'b1';
const B = '/b/example-cement';
const meWith = (permissions: string[], roleKey?: string): Me => ({
  ...managerMe,
  businesses: [
    {
      ...business({ permissions }),
      ...(roleKey
        ? { role: { id: 'r9', key: roleKey, nameEn: 'Salesman', nameBn: 'বিক্রয়কর্মী' } }
        : {}),
    },
  ],
});
const MANAGER = ['customer.view', 'customer.due.view', 'sr.performance.view', 'sr.target.manage'];

const summary: CustomerSummary = {
  customerCount: 3,
  due: '1000.00',
  dueCount: 1,
  advance: '300.00',
  advanceCount: 1,
  creditLimit: '1500.00',
  creditLimitCount: 2,
  overLimitCount: 1,
  overLimitAmount: '500.00',
};
const month: SrMonth & { month: string } = {
  month: '2026-12',
  user: { id: 'u3', name: 'Karim' },
  target: {
    quantities: [{ unitKey: 'bag', quantity: '400' }],
    salesTarget: '100000.00',
    collectionTarget: '50000.00',
    note: 'Eid push',
    version: 1,
    updatedBy: null,
    updatedAt: '2026-12-29T08:00:00.000Z',
  },
  units: [{ unitKey: 'bag', target: '400', delivered: '50', progress: 12 }],
  salesAmount: '25000.00',
  salesProgress: 25,
  collectionAmount: '10000.00',
  collectionProgress: 20,
  customerCount: 3,
  dueAmount: '1000.00',
  dueCustomerCount: 1,
};
const customer = (id: string, name: string, balance: string, limit: string | null): Customer => ({
  id,
  code: `C-${id}`,
  nameEn: name,
  nameBn: null,
  phone: '+8801711000000',
  address: null,
  area: { id: 'a1', nameEn: 'Station Road', nameBn: 'স্টেশন রোড', sortOrder: 1 },
  currentBalance: balance,
  creditLimit: limit,
  openingBalance: '0.00',
  isActive: true,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
});
const page = (items: Customer[]) => ({ items, page: 1, pageSize: 10, total: items.length });
const queryOf = (url: string) => Object.fromEntries(new URL(url, 'http://x').searchParams);

describe('<CustomerTotals>', () => {
  it('due, credit limit, over the limit, advance and how many, for the filters given', async () => {
    const { calls } = mockApi({ [`GET ${B}/customers/summary`]: () => json(200, summary) });
    const { container } = renderInBusiness(
      <CustomerTotals slug="example-cement" businessId={BID} filters={{ territoryId: 't1' }} />,
      { me: meWith(MANAGER) },
    );
    const cards = await screen.findByRole('region', { name: 'Customers in all' });
    expect(await within(cards).findByText('৳1,000')).toBeInTheDocument();
    expect(cards).toHaveTextContent('1 of 3 owes');
    expect(cards).toHaveTextContent('৳1,500');
    expect(cards).toHaveTextContent('2 customers have a limit');
    expect(cards).toHaveTextContent('1 customer over their limit');
    expect(cards).toHaveTextContent('1 customer paid ahead');
    expect(queryOf(calls[0]!.url)).toEqual({ territoryId: 't1' });
    await expectNoA11yViolations(container);
  });

  it('no cards and no request without customer.due.view; a 403 shows nothing', async () => {
    const { calls } = mockApi({
      [`GET ${B}/customers/summary`]: () => apiError(403, 'FORBIDDEN'),
    });
    const { container } = renderInBusiness(
      <CustomerTotals slug="example-cement" businessId={BID} filters={{}} />,
      { me: meWith(['customer.view']) },
    );
    expect(container).toBeEmptyDOMElement();
    expect(calls).toHaveLength(0);
  });
});

describe('<SalesmanView>', () => {
  it('a manager sees a salesman: the month, the cards, and the biggest due first', async () => {
    const { calls } = mockApi({
      [`GET ${B}/product-units`]: () =>
        json(200, {
          defaultUnitKey: 'bag',
          items: [{ key: 'bag', nameEn: 'Bag', nameBn: 'বস্তা', decimals: 0 }],
        }),
      [`GET ${B}/sr-performance/u3`]: () => json(200, month),
      [`GET ${B}/customers/summary`]: () => json(200, summary),
      [`GET ${B}/customers`]: () =>
        json(
          200,
          page([
            customer('c1', 'Over Store', '1000.00', '500.00'),
            customer('c2', 'Ahead Store', '-300.00', '1000.00'),
          ]),
        ),
    });
    const { container } = renderInBusiness(
      <SalesmanView slug="example-cement" businessId={BID} userId="u3" />,
      { me: meWith(MANAGER) },
    );
    expect(await screen.findByRole('heading', { name: 'Karim' })).toBeInTheDocument();
    expect(screen.getByText('Salesman · December 2026')).toBeInTheDocument();
    expect(
      screen.getByRole('progressbar', { name: 'Karim: sales target reached' }),
    ).toHaveAttribute('aria-valuenow', '25');
    expect(screen.getByText(/Eid push/)).toBeInTheDocument();
    // The main target, in bags: 50 of 400 delivered.
    const bags = await screen.findByText('Bag delivered');
    expect(bags.closest('div')!.parentElement).toHaveTextContent('50 / 400');
    expect(screen.getByRole('progressbar', { name: 'Karim: Bag target reached' })).toHaveAttribute(
      'aria-valuenow',
      '12',
    );

    const row = (await screen.findByRole('rowheader', { name: /Over Store/ })).closest('tr')!;
    expect(row).toHaveTextContent('Over the limit');
    expect(within(row).getByRole('link', { name: 'Over Store' })).toHaveAttribute(
      'href',
      '/b/example-cement/customers/c1',
    );
    const other = screen.getByRole('rowheader', { name: /Ahead Store/ }).closest('tr')!;
    expect(other).not.toHaveTextContent('Over the limit');

    const urls = calls.map((c) => c.url);
    expect(urls.find((u) => u.includes('/customers/summary'))).toContain('srId=u3');
    const list = urls.find((u) => /\/customers\?/.test(u))!;
    expect(queryOf(list)).toMatchObject({ srId: 'u3', sort: 'balance', page: '1' });
    expect(screen.getByRole('link', { name: 'All customers' })).toHaveAttribute(
      'href',
      '/b/example-cement/customers?sr=u3',
    );
    await expectNoA11yViolations(container);
  });

  it('the manager changes the target from the page', async () => {
    mockApi({
      [`GET ${B}/sr-performance/u3`]: () => json(200, month),
      [`GET ${B}/customers/summary`]: () => json(200, summary),
      [`GET ${B}/customers`]: () => json(200, page([])),
      [`PUT ${B}/sr-targets`]: () => json(200, month),
    });
    renderInBusiness(<SalesmanView slug="example-cement" businessId={BID} userId="u3" />, {
      me: meWith(MANAGER),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Change target' }));
    const dialog = screen.getByRole('dialog', { name: "Karim's targets for December 2026" });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText("Karim's targets saved.")).toBeInTheDocument();
  });

  it('a salesman sees their own work, with no target button', async () => {
    const { calls } = mockApi({
      [`GET ${B}/sr-performance/me`]: () =>
        json(200, {
          ...month,
          target: null,
          salesProgress: null,
          collectionProgress: null,
          units: [{ unitKey: 'bag', target: null, delivered: '50', progress: null }],
        }),
      [`GET ${B}/customers/summary`]: () => json(200, summary),
      [`GET ${B}/customers`]: () =>
        json(200, page([customer('c1', 'Over Store', '1000.00', '500.00')])),
    });
    renderInBusiness(<SalesmanView slug="example-cement" businessId={BID} />, {
      me: meWith(['customer.view', 'customer.due.view'], 'salesman'),
    });
    expect(await screen.findByRole('heading', { name: 'My work' })).toBeInTheDocument();
    expect(screen.getAllByText('No target set for this month')).toHaveLength(2);
    // Without `product.view` the unit shows by its key: nothing breaks.
    expect(screen.getByText('No bag target this month')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /target/ })).not.toBeInTheDocument();
    await screen.findByRole('rowheader', { name: /Over Store/ });
    const urls = calls.map((c) => c.url);
    expect(urls.some((u) => u.includes('/sr-performance/u3'))).toBe(false);
    expect(urls.find((u) => u.includes('/customers/summary'))).not.toContain('srId');
  });

  it('without due access: no cards, no due column, and the list by area', async () => {
    const { calls } = mockApi({
      [`GET ${B}/sr-performance/me`]: () => json(200, month),
      [`GET ${B}/customers`]: () => {
        const {
          currentBalance: _b,
          creditLimit: _l,
          ...plain
        } = customer('c1', 'Store', '0', null);
        return json(200, page([plain as Customer]));
      },
    });
    renderInBusiness(<SalesmanView slug="example-cement" businessId={BID} />, {
      me: meWith(['customer.view'], 'salesman'),
    });
    await screen.findByRole('rowheader', { name: /Store/ });
    expect(screen.getByRole('heading', { name: 'Customers' })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Due' })).not.toBeInTheDocument();
    expect(calls.some((c) => c.url.includes('/customers/summary'))).toBe(false);
    expect(calls.find((c) => /\/customers\?/.test(c.url))!.url).not.toContain('sort=');
  });
});

describe('<SalesmenCards>', () => {
  it('a card per salesman opens their page', async () => {
    mockApi({
      [`GET ${B}/sr-performance`]: () =>
        json(200, { month: '2026-12', items: [month], page: 1, pageSize: 10, total: 1 }),
    });
    const { container } = renderInBusiness(
      <SalesmenCards slug="example-cement" businessId={BID} />,
      { me: meWith(MANAGER) },
    );
    const card = await screen.findByRole('link', { name: "Open Karim's page" });
    expect(card).toHaveAttribute('href', '/b/example-cement/customers/salesmen/u3');
    expect(card).toHaveTextContent('3 customers');
    expect(card).toHaveTextContent('৳1,000');
    expect(card).toHaveTextContent('1 owing');
    await expectNoA11yViolations(container);
  });
});
