import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@/core/auth/types';
import {
  MANAGER_PERMISSIONS,
  OWNER_PERMISSIONS,
  SALESMAN_PERMISSIONS,
  business,
  managerMe,
} from '../../../../../test/fixtures/me';
import { apiError, json, mockApi, renderInBusiness } from '../../../../../test/settings-utils';
import { clickMoreItem, expectNoA11yViolations, openMore } from '../../../../../test/utils';
import type { Customer, TerritoryTree } from '../types';
import { CustomerDetail } from './customer-detail';
import { CustomerForm } from './customer-form';
import { CustomersList } from './customers-list';

const nav = vi.hoisted(() => ({ search: '', replace: vi.fn(), push: vi.fn(), back: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: nav.replace,
    push: nav.push,
    back: nav.back,
    prefetch: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => '/b/example-cement/customers',
  useSearchParams: () => new URLSearchParams(nav.search),
}));
beforeEach(() => {
  nav.search = '';
  nav.replace.mockReset();
  nav.push.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

const BID = 'b1';
const B = '/b/example-cement';
const meWith = (permissions: string[]): Me => ({
  ...managerMe,
  businesses: [business({ permissions })],
});
const salesmanMe = meWith(SALESMAN_PERMISSIONS);
const ownerMe = meWith(OWNER_PERMISSIONS);

function customer(overrides: Partial<Customer> = {}, withDue = true): Customer {
  const c: Customer = {
    id: 'cu1',
    code: 'C-00002',
    nameEn: 'Sample Store Two',
    nameBn: 'নমুনা স্টোর দুই',
    phone: '+8801000000002',
    address: null,
    area: null,
    openingBalance: '12500.00',
    currentBalance: '1250000.00',
    creditLimit: null,
    isActive: true,
    createdAt: '2026-11-17T08:38:04.236Z',
    updatedAt: '2026-11-17T08:38:04.236Z',
    ...overrides,
  };
  if (!withDue) {
    delete c.openingBalance;
    delete c.currentBalance;
    delete c.creditLimit;
  }
  return c;
}
const page = (items: Customer[], total = items.length) => ({ items, page: 1, pageSize: 10, total });

const AREAS = [
  {
    id: 'ar1',
    nameEn: 'Bhairab',
    nameBn: 'ভৈরব',
    sortOrder: 0,
    isActive: true,
    createdAt: '2026-11-17T08:38:04.236Z',
    updatedAt: '2026-11-17T08:38:04.236Z',
  },
  {
    id: 'ar2',
    nameEn: 'Kuliarchar',
    nameBn: 'কুলিয়ারচর',
    sortOrder: 10,
    isActive: true,
    createdAt: '2026-11-17T08:38:04.236Z',
    updatedAt: '2026-11-17T08:38:04.236Z',
  },
];
const stamp = { createdAt: '2026-11-17T08:38:04.236Z', updatedAt: '2026-11-17T08:38:04.236Z' };
const node = { sortOrder: 0, isActive: true, version: 1, customerCount: 0, ...stamp };
const TREE: TerritoryTree = {
  zones: [],
  territories: [],
  areas: [
    { ...node, id: 'ar1', nameEn: 'Bhairab', nameBn: 'ভৈরব', territoryId: null },
    { ...node, id: 'ar2', nameEn: 'Kuliarchar', nameBn: 'কুলিয়ারচর', territoryId: null },
  ],
  routes: [
    { ...node, id: 'rt1', nameEn: 'Station Road', nameBn: 'স্টেশন রোড', areaId: 'ar1' },
    {
      ...node,
      id: 'rt2',
      nameEn: 'Old Road',
      nameBn: 'পুরনো রোড',
      areaId: 'ar1',
      isActive: false,
    },
  ],
  markets: [{ ...node, id: 'mk1', nameEn: 'Bazar', nameBn: 'বাজার', routeId: 'rt1' }],
  customersWithoutArea: 0,
};
const areaRef = (a: (typeof AREAS)[number]) => ({
  id: a.id,
  nameEn: a.nameEn,
  nameBn: a.nameBn,
  sortOrder: a.sortOrder,
});
const areasRoute = { [`GET ${B}/customer-areas`]: () => json(200, { items: AREAS }) };

describe('<CustomersList>', () => {
  it('manager (customer.due.view): due with lakh grouping, "no limit", advance label', async () => {
    mockApi({
      ...areasRoute,
      [`GET ${B}/customers`]: () =>
        json(
          200,
          page([
            customer({ deliveredAmount: '2200.00', collectedAmount: '1000.00' }),
            customer({
              id: 'cu2',
              nameEn: 'Advance Shop',
              nameBn: null,
              currentBalance: '-200.50',
              creditLimit: '50000.00',
            }),
          ]),
        ),
    });
    renderInBusiness(<CustomersList slug="example-cement" businessId={BID} />, { me: managerMe });
    expect(await screen.findByRole('columnheader', { name: 'Current due' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Delivered' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Collected' })).toBeInTheDocument();
    const first = screen.getByRole('rowheader', { name: /Sample Store Two/ }).closest('tr')!;
    expect(first).toHaveTextContent('৳12,50,000');
    expect(first).toHaveTextContent('No limit');
    expect(first).toHaveTextContent('৳2,200');
    expect(first).toHaveTextContent('৳1,000');
    // Current due and Collected are bold; Delivered is not.
    expect(screen.getByText('৳12,50,000')).toHaveClass('font-semibold');
    expect(screen.getByText('৳1,000')).toHaveClass('font-semibold');
    expect(screen.getByText('৳2,200')).not.toHaveClass('font-semibold');
    const advance = screen.getByRole('rowheader', { name: /Advance Shop/ }).closest('tr')!;
    expect(advance).toHaveTextContent('৳201');
    expect(advance).toHaveTextContent('Advance');
    expect(advance).not.toHaveTextContent('-৳');
    expect(advance).toHaveTextContent('৳50,000');
  });

  it('salesman (no customer.due.view): no due or credit-limit column, no amounts', async () => {
    mockApi({
      ...areasRoute,
      [`GET ${B}/customers`]: () => json(200, page([customer({}, false)])),
    });
    const { container } = renderInBusiness(
      <CustomersList slug="example-cement" businessId={BID} />,
      { me: salesmanMe },
    );
    await screen.findByRole('rowheader', { name: /Sample Store Two/ });
    expect(screen.queryByRole('columnheader', { name: 'Current due' })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Credit limit' })).not.toBeInTheDocument();
    expect(container).not.toHaveTextContent('৳');
    // salesman has customer.manage: may add customers
    expect(screen.getByRole('link', { name: 'New customer' })).toBeInTheDocument();
  });

  it('search by name, phone or code goes to the API from the URL; paging', async () => {
    nav.search = 'search=01000000002&page=2';
    const { calls } = mockApi({
      ...areasRoute,
      [`GET ${B}/customers`]: () => json(200, { ...page([customer()], 12), page: 2 }),
    });
    renderInBusiness(<CustomersList slug="example-cement" businessId={BID} />, { me: managerMe });
    await screen.findByRole('rowheader', { name: /Sample Store Two/ });
    expect(calls.find((c) => c.path.endsWith('/customers'))!.url).toBe(
      '/api/v1/b/example-cement/customers?search=01000000002&page=2',
    );
    expect(screen.getByRole('searchbox', { name: 'Search' })).toHaveValue('01000000002');
    expect(screen.getByRole('link', { name: 'Page 1' })).toHaveAttribute(
      'href',
      '/b/example-cement/customers?search=01000000002',
    );
  });

  it('is in Bengali and has no basic a11y violations', async () => {
    mockApi({
      ...areasRoute,
      [`GET ${B}/customers`]: () => json(200, page([customer({ currentBalance: '-1500.00' })])),
    });
    const { container } = renderInBusiness(
      <CustomersList slug="example-cement" businessId={BID} />,
      { me: managerMe, locale: 'bn' },
    );
    const row = (await screen.findByRole('rowheader', { name: /নমুনা স্টোর দুই/ })).closest('tr')!;
    expect(row).toHaveTextContent('৳১,৫০০');
    expect(row).toHaveTextContent('অগ্রিম');
    await expectNoA11yViolations(container);
  });
});

describe('<CustomerForm> create', () => {
  const fill = async (phone: string) => {
    await userEvent.type(screen.getByLabelText('Name (English)'), 'Karim Store');
    await userEvent.type(screen.getByLabelText('Phone'), phone);
  };

  it('phone required and checked; duplicate phone (409) shown on the phone field', async () => {
    const { calls } = mockApi({
      ...areasRoute,
      [`POST ${B}/customers`]: () => apiError(409, 'PHONE_DUPLICATE', 'phone'),
    });
    renderInBusiness(<CustomerForm slug="example-cement" businessId={BID} />, { me: managerMe });
    await userEvent.type(screen.getByLabelText('Name (English)'), 'Karim Store');
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(screen.getByLabelText('Phone')).toHaveAccessibleDescription(/This field is required/);
    await userEvent.type(screen.getByLabelText('Phone'), '12345');
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(screen.getByLabelText('Phone')).toHaveAccessibleDescription(
      /Enter a valid phone number/,
    );
    expect(calls.filter((c) => c.path.endsWith('/customers'))).toHaveLength(0);

    await userEvent.clear(screen.getByLabelText('Phone'));
    await userEvent.type(screen.getByLabelText('Phone'), '01000000002');
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(
      await screen.findByText('A customer with this phone number already exists.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Phone')).toHaveAttribute('aria-invalid', 'true');
  });

  it('manager: opening due (negative = advance) and credit limit sent as strings', async () => {
    const { calls } = mockApi({
      ...areasRoute,
      [`POST ${B}/customers`]: () => json(201, customer({ id: 'cu9' })),
    });
    renderInBusiness(<CustomerForm slug="example-cement" businessId={BID} />, { me: managerMe });
    await fill('০১৭০০০০০০০০');
    await userEvent.type(screen.getByLabelText('Opening due'), '-200');
    expect(screen.getByText('Advance')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Credit limit'), '50,000');
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({
      nameEn: 'Karim Store',
      phone: '০১৭০০০০০০০০',
      openingBalance: '-200',
      creditLimit: '50000',
    });
    expect(nav.push).toHaveBeenCalledWith('/b/example-cement/customers/cu9?saved=created');
  });

  it('salesman: only name, phone, address; no due fields shown or sent; one request on double click', async () => {
    let resolve: (r: Response) => void = () => {};
    const { calls } = mockApi({
      ...areasRoute,
      [`POST ${B}/customers`]: () => new Promise<Response>((r) => (resolve = r)),
    });
    renderInBusiness(<CustomerForm slug="example-cement" businessId={BID} />, { me: salesmanMe });
    expect(screen.queryByLabelText('Opening due')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Credit limit')).not.toBeInTheDocument();
    await fill('01700000000');
    await userEvent.dblClick(screen.getByRole('button', { name: 'Create' }));
    expect(calls.filter((c) => c.path.endsWith('/customers'))).toHaveLength(1);
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({
      nameEn: 'Karim Store',
      phone: '01700000000',
    });
    await act(async () => resolve(json(201, customer({}, false))));
  });
});

describe('<CustomerForm> edit', () => {
  it('manager (no customer.balance.edit): balances read-only; cleared area → null; same phone in another format not sent', async () => {
    const { calls } = mockApi({
      ...areasRoute,
      [`PATCH ${B}/customers/cu1`]: () => json(200, customer()),
    });
    renderInBusiness(
      <CustomerForm
        slug="example-cement"
        businessId={BID}
        customer={customer({ area: areaRef(AREAS[0]!) })}
      />,
      { me: managerMe },
    );
    expect(screen.getByText('Changing these needs owner-level permission.')).toBeInTheDocument();
    expect(screen.getByLabelText('Opening due')).toHaveAttribute('readonly');
    // The current area is selected; the API's areas are the options.
    expect(
      await screen.findByRole('option', { name: 'Bhairab', selected: true }),
    ).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText('Phone'));
    await userEvent.type(screen.getByLabelText('Phone'), '01000000002');
    await userEvent.selectOptions(screen.getByLabelText('Area'), '');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(calls.find((c) => c.method === 'PATCH')!.body).toEqual({ areaId: null });
  });

  it('owner: changing opening due or removing the credit limit needs a reason', async () => {
    const { calls } = mockApi({
      ...areasRoute,
      [`PATCH ${B}/customers/cu1`]: () => json(200, customer()),
    });
    renderInBusiness(
      <CustomerForm
        slug="example-cement"
        businessId={BID}
        customer={customer({ creditLimit: '50000.00' })}
      />,
      { me: ownerMe },
    );
    await userEvent.clear(screen.getByLabelText('Opening due'));
    await userEvent.type(screen.getByLabelText('Opening due'), '13000');
    await userEvent.clear(screen.getByLabelText('Credit limit'));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByLabelText('Reason for the change')).toHaveAccessibleDescription(/Write why/);
    expect(calls.filter((c) => c.method === 'PATCH')).toHaveLength(0);
    await userEvent.type(
      screen.getByLabelText('Reason for the change'),
      'opening balance was mistyped',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(calls.find((c) => c.method === 'PATCH')!.body).toEqual({
      openingBalance: '13000',
      creditLimit: null,
      reason: 'opening balance was mistyped',
    });
  });
});

describe('customer area (select, inline create, filter)', () => {
  it('create: choosing an area sends areaId', async () => {
    const { calls } = mockApi({
      ...areasRoute,
      [`POST ${B}/customers`]: () => json(201, customer({ id: 'cu9' })),
    });
    renderInBusiness(<CustomerForm slug="example-cement" businessId={BID} />, { me: managerMe });
    await userEvent.type(screen.getByLabelText('Name (English)'), 'Karim Store');
    await userEvent.type(screen.getByLabelText('Phone'), '01700000000');
    await userEvent.selectOptions(await screen.findByLabelText('Area'), 'ar2');
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(calls.find((c) => c.method === 'POST' && c.path.endsWith('/customers'))!.body).toEqual({
      nameEn: 'Karim Store',
      phone: '01700000000',
      areaId: 'ar2',
    });
  });

  it('create: a new area is made inline and selected, then sent with the customer', async () => {
    const created = {
      id: 'ar9',
      nameEn: 'Shibpur',
      nameBn: 'শিবপুর',
      sortOrder: 0,
      isActive: true,
      createdAt: '2026-11-17T08:38:04.236Z',
      updatedAt: '2026-11-17T08:38:04.236Z',
    };
    const { calls } = mockApi({
      ...areasRoute,
      [`POST ${B}/customer-areas`]: () => json(201, created),
      [`POST ${B}/customers`]: () => json(201, customer({ id: 'cu9' })),
    });
    renderInBusiness(<CustomerForm slug="example-cement" businessId={BID} />, { me: managerMe });
    await userEvent.type(screen.getByLabelText('Name (English)'), 'Karim Store');
    await userEvent.type(screen.getByLabelText('Phone'), '01700000000');
    await userEvent.click(screen.getByRole('button', { name: 'New area' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Name (English)'), 'Shibpur');
    await userEvent.type(within(dialog).getByLabelText('Name (Bangla)'), 'শিবপুর');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create' }));
    expect(
      await screen.findByRole('option', { name: 'Shibpur', selected: true }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(
      calls.find((c) => c.method === 'POST' && c.path.endsWith('/customer-areas'))!.body,
    ).toEqual({
      nameEn: 'Shibpur',
      nameBn: 'শিবপুর',
    });
    expect(calls.find((c) => c.method === 'POST' && c.path.endsWith('/customers'))!.body).toEqual({
      nameEn: 'Karim Store',
      phone: '01700000000',
      areaId: 'ar9',
    });
  });

  it('list: the area name shows; the area filter and sort write to the URL', async () => {
    mockApi({
      ...areasRoute,
      [`GET ${B}/territory`]: () => json(200, TREE),
      [`GET ${B}/customers`]: () => json(200, page([customer({ area: areaRef(AREAS[0]!) })])),
    });
    renderInBusiness(<CustomersList slug="example-cement" businessId={BID} />, { me: managerMe });
    const row = (await screen.findByRole('rowheader', { name: /Sample Store Two/ })).closest('tr')!;
    expect(row).toHaveTextContent('Bhairab');
    await screen.findByRole('option', { name: 'Kuliarchar' });
    await userEvent.selectOptions(screen.getByLabelText('Area'), 'ar2');
    expect(nav.replace).toHaveBeenCalledWith('/b/example-cement/customers?area=ar2', {
      scroll: false,
    });
    await userEvent.selectOptions(screen.getByLabelText('Sort'), 'newest');
    expect(nav.replace).toHaveBeenCalledWith('/b/example-cement/customers?sort=newest', {
      scroll: false,
    });
  });

  it('without territory.view the area filter reads the area list', async () => {
    mockApi({
      ...areasRoute,
      [`GET ${B}/customers`]: () => json(200, page([customer()])),
    });
    renderInBusiness(<CustomersList slug="example-cement" businessId={BID} />, {
      me: meWith(['customer.view']),
    });
    await screen.findByRole('option', { name: 'Kuliarchar' });
    await userEvent.selectOptions(screen.getByLabelText('Area'), 'ar2');
    expect(nav.replace).toHaveBeenCalledWith('/b/example-cement/customers?area=ar2', {
      scroll: false,
    });
    expect(screen.queryByLabelText('Zone')).not.toBeInTheDocument();
  });

  it('create: a route and a market follow the area; a new area clears them', async () => {
    const { calls } = mockApi({
      ...areasRoute,
      [`GET ${B}/territory`]: () => json(200, TREE),
      [`POST ${B}/customers`]: () => json(201, customer({ id: 'cu9' })),
    });
    renderInBusiness(<CustomerForm slug="example-cement" businessId={BID} />, { me: managerMe });
    await userEvent.type(screen.getByLabelText('Name (English)'), 'Karim Store');
    await userEvent.type(screen.getByLabelText('Phone'), '01700000000');
    expect(screen.queryByLabelText('Route')).not.toBeInTheDocument();
    await userEvent.selectOptions(await screen.findByLabelText('Area'), 'ar1');
    // Only the active routes of Bhairab; markets appear once a route is chosen.
    const route = await screen.findByLabelText('Route');
    expect(
      within(route)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['None', 'Station Road']);
    expect(screen.queryByLabelText('Market')).not.toBeInTheDocument();
    await userEvent.selectOptions(route, 'rt1');
    await userEvent.selectOptions(screen.getByLabelText('Market'), 'mk1');
    await userEvent.selectOptions(screen.getByLabelText('Area'), 'ar2');
    expect(screen.queryByLabelText('Route')).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Area'), 'ar1');
    expect(screen.getByLabelText('Route')).toHaveValue('');
    await userEvent.selectOptions(screen.getByLabelText('Route'), 'rt1');
    await userEvent.selectOptions(screen.getByLabelText('Market'), 'mk1');
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(calls.find((c) => c.method === 'POST' && c.path.endsWith('/customers'))!.body).toEqual({
      nameEn: 'Karim Store',
      phone: '01700000000',
      areaId: 'ar1',
      routeId: 'rt1',
      marketId: 'mk1',
    });
  });

  it('edit: clearing the route sends routeId null (the API clears the market too)', async () => {
    const placed = customer({
      area: areaRef(AREAS[0]!),
      route: { id: 'rt1', nameEn: 'Station Road', nameBn: 'স্টেশন রোড' },
      market: { id: 'mk1', nameEn: 'Bazar', nameBn: 'বাজার' },
    });
    const { calls } = mockApi({
      ...areasRoute,
      [`GET ${B}/territory`]: () => json(200, TREE),
      [`PATCH ${B}/customers/cu1`]: () => json(200, placed),
    });
    renderInBusiness(<CustomerForm slug="example-cement" businessId={BID} customer={placed} />, {
      me: managerMe,
    });
    const route = await screen.findByLabelText('Route');
    await screen.findByRole('option', { name: 'Station Road', selected: true });
    await userEvent.selectOptions(route, '');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(calls.find((c) => c.method === 'PATCH')!.body).toEqual({
      routeId: null,
      marketId: null,
    });
  });
});

describe('<CustomerDetail>', () => {
  it('salesman: no due rows; manager without customer.deactivate: no deactivate button', async () => {
    mockApi({ [`GET ${B}/customers/cu1`]: () => json(200, customer({}, false)) });
    const { container, unmount } = renderInBusiness(
      <CustomerDetail slug="example-cement" businessId={BID} id="cu1" />,
      { me: salesmanMe },
    );
    await screen.findByRole('heading', { name: 'Sample Store Two' });
    expect(container).not.toHaveTextContent('Current due');
    expect(container).not.toHaveTextContent('Opening due');
    unmount();

    mockApi({
      [`GET ${B}/customers/cu1`]: () => json(200, customer({ openingBalance: '-500.00' })),
    });
    renderInBusiness(<CustomerDetail slug="example-cement" businessId={BID} id="cu1" />, {
      me: meWith(MANAGER_PERMISSIONS),
    });
    const opening = (await screen.findByText('Opening due')).nextSibling as HTMLElement;
    expect(opening).toHaveTextContent('৳500');
    expect(opening).toHaveTextContent('Advance');
    await openMore();
    expect(screen.queryByRole('button', { name: 'Deactivate' })).not.toBeInTheDocument();
  });

  it('owner deactivates with reason; customers, the collections that show them, the fund position and the territory counts refreshed', async () => {
    const { calls } = mockApi({
      [`GET ${B}/customers/cu1`]: () => json(200, customer()),
      [`PATCH ${B}/customers/cu1`]: () => json(200, customer({ isActive: false })),
    });
    const { invalidate } = renderInBusiness(
      <CustomerDetail slug="example-cement" businessId={BID} id="cu1" />,
      { me: ownerMe },
    );
    await clickMoreItem('Deactivate');
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Reason for the change'), 'shop closed');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Deactivate' }));
    expect(await screen.findByText('Status saved.')).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'PATCH')!.body).toEqual({
      isActive: false,
      reason: 'shop closed',
    });
    expect(invalidate.mock.calls.map(([f]) => f?.queryKey)).toEqual([
      ['dealership', BID, 'customers'],
      ['dealership', BID, 'collections'],
      ['dealership', BID, 'fundPosition'],
      ['dealership', BID, 'territory'],
    ]);
  });

  it('bold current due and collected; Ledger link; "Take a collection" opens a modal and shows a notice', async () => {
    const { calls } = mockApi({
      [`GET ${B}/customers/cu1`]: () =>
        json(200, customer({ deliveredAmount: '2200.00', collectedAmount: '1000.00' })),
      [`GET ${B}/customers`]: () => json(200, page([])),
      [`GET ${B}/collection-methods`]: () => json(200, { items: ['cash'] }),
      [`GET ${B}/orders`]: () => json(200, page([])),
      [`POST ${B}/collections`]: () => json(201, { id: 'col9' }),
    });
    renderInBusiness(<CustomerDetail slug="example-cement" businessId={BID} id="cu1" />, {
      me: ownerMe,
    });
    await screen.findByRole('heading', { name: 'Sample Store Two' });
    expect(screen.getByText('৳12,50,000')).toHaveClass('font-semibold');
    expect(screen.getByText('৳1,000')).toHaveClass('font-semibold');
    expect(screen.getByText('৳2,200')).not.toHaveClass('font-semibold');
    expect(screen.getByRole('link', { name: 'Ledger' })).toHaveAttribute(
      'href',
      `${B}/customers/cu1/ledger`,
    );

    await clickMoreItem('Take a collection');
    const dialog = screen.getByRole('dialog', { name: 'Take a collection' });
    await userEvent.type(within(dialog).getByLabelText('Amount'), '5000');
    await userEvent.selectOptions(within(dialog).getByLabelText('Method'), 'cash');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('The collection was saved.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(calls.find((c) => c.method === 'POST')!.body).toMatchObject({ customerId: 'cu1' });
    expect(nav.push).not.toHaveBeenCalled();
  });

  it('no "Take a collection" without collection.create; no Ledger link without customer.due.view', async () => {
    mockApi({ [`GET ${B}/customers/cu1`]: () => json(200, customer({}, false)) });
    renderInBusiness(<CustomerDetail slug="example-cement" businessId={BID} id="cu1" />, {
      me: salesmanMe,
    });
    await screen.findByRole('heading', { name: 'Sample Store Two' });
    await openMore();
    expect(screen.queryByRole('button', { name: 'Take a collection' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Ledger' })).not.toBeInTheDocument();
  });
});

describe('row Details and Actions (customers)', () => {
  const routes = {
    ...areasRoute,
    [`GET ${B}/customers`]: () => json(200, page([customer()])),
  };

  it('salesman: Details link and an Actions menu with Edit only', async () => {
    mockApi(routes);
    renderInBusiness(<CustomersList slug="example-cement" businessId={BID} />, {
      me: salesmanMe,
    });
    expect(
      await screen.findByRole('link', { name: 'Details of Sample Store Two' }),
    ).toHaveAttribute('href', `${B}/customers/cu1`);
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Sample Store Two' }));
    expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute(
      'href',
      `${B}/customers/cu1/edit`,
    );
    expect(screen.queryByRole('button', { name: 'Deactivate' })).not.toBeInTheDocument();
  });

  it('no manage and no deactivate permission → no Actions menu', async () => {
    mockApi(routes);
    renderInBusiness(<CustomersList slug="example-cement" businessId={BID} />, {
      me: meWith(['customer.view']),
    });
    await screen.findByRole('link', { name: 'Details of Sample Store Two' });
    expect(
      screen.queryByRole('button', { name: 'Actions for Sample Store Two' }),
    ).not.toBeInTheDocument();
  });

  it('owner: deactivate from the menu sends the reason; Bengali; a11y', async () => {
    const { calls } = mockApi({
      ...routes,
      [`PATCH ${B}/customers/cu1`]: () => json(200, customer({ isActive: false })),
    });
    const { container, invalidate } = renderInBusiness(
      <CustomersList slug="example-cement" businessId={BID} />,
      { me: ownerMe, locale: 'bn' },
    );
    await userEvent.click(await screen.findByRole('button', { name: 'নমুনা স্টোর দুই-এর কাজ' }));
    await userEvent.click(screen.getByRole('button', { name: 'নিষ্ক্রিয় করুন' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByRole('textbox'), 'shop closed');
    await userEvent.click(within(dialog).getByRole('button', { name: 'নিষ্ক্রিয় করুন' }));
    expect(calls.find((c) => c.method === 'PATCH')!.body).toEqual({
      isActive: false,
      reason: 'shop closed',
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['dealership', BID, 'customers'] });
    await expectNoA11yViolations(container);
  });
});

describe('API error codes in the customer form', () => {
  it('server-side invalid phone shows under the phone field', async () => {
    mockApi({
      ...areasRoute,
      [`POST ${B}/customers`]: () => apiError(400, 'PHONE_INVALID', 'phone'),
    });
    renderInBusiness(<CustomerForm slug="example-cement" businessId={BID} />, {
      me: managerMe,
      locale: 'bn',
    });
    await userEvent.type(screen.getByLabelText('নাম (ইংরেজি)'), 'Karim Store');
    await userEvent.type(screen.getByLabelText('ফোন'), '01000000009');
    await userEvent.click(screen.getByRole('button', { name: 'তৈরি করুন' }));
    expect(
      await screen.findByText('সঠিক বাংলাদেশি মোবাইল নম্বর দিন, যেমন 01712345678।'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('ফোন')).toHaveAttribute('aria-invalid', 'true');
  });
});

describe('customer "Request a correction"', () => {
  it('manager with change.request: due fields and status may be requested; owner sees no button', async () => {
    mockApi({ [`GET ${B}/customers/cu1`]: () => json(200, customer()) });
    const staff = meWith([...MANAGER_PERMISSIONS, 'change.request']);
    const { unmount } = renderInBusiness(
      <CustomerDetail slug="example-cement" businessId={BID} id="cu1" />,
      { me: staff },
    );
    await clickMoreItem('Request a correction');
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByLabelText(/Change Opening due/)).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Change Credit limit/)).toBeInTheDocument();
    expect(within(dialog).getByText('Ask to deactivate')).toBeInTheDocument();
    unmount();
    renderInBusiness(<CustomerDetail slug="example-cement" businessId={BID} id="cu1" />, {
      me: ownerMe,
    });
    await screen.findByRole('heading', { name: 'Sample Store Two' });
    await openMore();
    expect(screen.queryByRole('button', { name: 'Request a correction' })).not.toBeInTheDocument();
  });
});

describe('salesman (SR) on customers', () => {
  it('list: the SR column; with sr.assign a salesman filter that writes ?sr=', async () => {
    const { calls } = mockApi({
      ...areasRoute,
      [`GET ${B}/territory`]: () => json(200, TREE),
      [`GET ${B}/sr-assignments/salesmen`]: () =>
        json(200, { items: [{ id: 'u9', name: 'Karim' }] }),
      [`GET ${B}/customers`]: () =>
        json(200, page([customer({ area: areaRef(AREAS[0]!), sr: { id: 'u9', name: 'Karim' } })])),
    });
    renderInBusiness(<CustomersList slug="example-cement" businessId={BID} />, {
      me: meWith([...MANAGER_PERMISSIONS, 'sr.assign']),
    });
    const row = (await screen.findByRole('rowheader', { name: /Sample Store Two/ })).closest('tr')!;
    expect(screen.getByRole('columnheader', { name: 'SR' })).toBeInTheDocument();
    expect(row).toHaveTextContent('Karim');
    await screen.findByRole('option', { name: 'Karim' });
    await userEvent.selectOptions(screen.getByLabelText('Salesman (SR)'), 'u9');
    expect(nav.replace).toHaveBeenCalledWith('/b/example-cement/customers?sr=u9', {
      scroll: false,
    });
    expect(calls.some((c) => c.path.endsWith('/sr-assignments/salesmen'))).toBe(true);
  });

  it('?sr= reaches the API as srId, for the list and its cards', async () => {
    nav.search = 'sr=u9';
    const { calls } = mockApi({
      ...areasRoute,
      [`GET ${B}/territory`]: () => json(200, TREE),
      [`GET ${B}/sr-assignments/salesmen`]: () => json(200, { items: [] }),
      [`GET ${B}/customers/summary`]: () =>
        json(200, {
          customerCount: 1,
          due: '0.00',
          dueCount: 0,
          advance: '0.00',
          advanceCount: 0,
          creditLimit: '0.00',
          creditLimitCount: 0,
          overLimitCount: 0,
          overLimitAmount: '0.00',
        }),
      [`GET ${B}/customers`]: () => json(200, page([customer({ sr: null })])),
    });
    renderInBusiness(<CustomersList slug="example-cement" businessId={BID} />, {
      me: meWith([...MANAGER_PERMISSIONS, 'sr.assign']),
    });
    await screen.findByRole('rowheader', { name: /Sample Store Two/ });
    const list = calls.find((c) => c.path.endsWith('/customers'))!;
    const cards = calls.find((c) => c.path.endsWith('/customers/summary'))!;
    expect(list.url).toContain('srId=u9');
    expect(cards.url).toBe('/api/v1/b/example-cement/customers/summary?srId=u9');
  });

  it('list without sr.assign: no salesman filter and no call for the salesmen', async () => {
    const { calls } = mockApi({
      ...areasRoute,
      [`GET ${B}/territory`]: () => json(200, TREE),
      [`GET ${B}/customers`]: () => json(200, page([customer({ sr: null })])),
    });
    renderInBusiness(<CustomersList slug="example-cement" businessId={BID} />, { me: managerMe });
    const row = (await screen.findByRole('rowheader', { name: /Sample Store Two/ })).closest('tr')!;
    expect(row).toHaveTextContent('—');
    expect(screen.queryByLabelText('Salesman (SR)')).not.toBeInTheDocument();
    expect(calls.some((c) => c.path.endsWith('/sr-assignments/salesmen'))).toBe(false);
  });

  it('form: a salesman chooses among their own areas only, and must choose one', async () => {
    const { calls } = mockApi({
      ...areasRoute,
      [`GET ${B}/territory-scope`]: () => json(200, { all: false, areaIds: ['ar2'] }),
      [`POST ${B}/customers`]: () => json(201, customer({}, false)),
    });
    renderInBusiness(<CustomerForm slug="example-cement" businessId={BID} />, { me: salesmanMe });
    await userEvent.type(screen.getByLabelText('Name (English)'), 'Karim Store');
    await userEvent.type(screen.getByLabelText('Phone'), '01700000000');
    const area = screen.getByLabelText('Area');
    await within(area).findByRole('option', { name: 'Kuliarchar' });
    expect(
      within(area)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Choose…', 'Kuliarchar']);
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(screen.getByText('This field is required.')).toBeInTheDocument();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
    await userEvent.selectOptions(area, 'ar2');
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    await vi.waitFor(() =>
      expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
        nameEn: 'Karim Store',
        phone: '01700000000',
        areaId: 'ar2',
      }),
    );
  });

  it('detail: the salesman in charge, or "No SR"', async () => {
    mockApi({
      [`GET ${B}/customers/cu1`]: () =>
        json(200, customer({ sr: { id: 'u9', name: 'Karim' } }, false)),
    });
    const { container } = renderInBusiness(
      <CustomerDetail slug="example-cement" businessId={BID} id="cu1" />,
      { me: salesmanMe },
    );
    await screen.findByRole('heading', { name: 'Sample Store Two' });
    expect(container).toHaveTextContent('Salesman (SR)');
    expect(container).toHaveTextContent('Karim');
  });
});
