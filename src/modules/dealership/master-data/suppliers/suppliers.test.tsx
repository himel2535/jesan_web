import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@/core/auth/types';
import { OWNER_PERMISSIONS, business, managerMe } from '../../../../../test/fixtures/me';
import { apiError, json, mockApi, renderInBusiness } from '../../../../../test/settings-utils';
import { clickMoreItem, expectNoA11yViolations } from '../../../../../test/utils';
import type { Supplier, SupplierSummary } from '../types';
import { SupplierDetail } from './supplier-detail';
import { SupplierForm } from './supplier-form';
import { SuppliersList } from './suppliers-list';

const nav = vi.hoisted(() => ({ search: '', replace: vi.fn(), push: vi.fn(), back: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: nav.replace,
    push: nav.push,
    back: nav.back,
    prefetch: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => '/b/example-cement/suppliers',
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
const ownerMe = meWith(OWNER_PERMISSIONS);

function supplier(overrides: Partial<Supplier> = {}, withDue = true): Supplier {
  const s: Supplier = {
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
    creditLimit: null,
    availableCredit: null,
    creditUsagePercent: null,
    isActive: true,
    createdAt: '2026-11-17T08:38:04.236Z',
    updatedAt: '2026-11-17T08:38:04.236Z',
    ...overrides,
  };
  if (!withDue) {
    delete s.openingBalance;
    delete s.currentBalance;
    delete s.purchasedAmount;
    delete s.paidAmount;
    delete s.creditLimit;
    delete s.availableCredit;
    delete s.creditUsagePercent;
  }
  return s;
}
const page = (items: Supplier[], total = items.length) => ({ items, page: 1, pageSize: 10, total });

const summary: SupplierSummary = {
  supplierCount: 4,
  due: '156000.00',
  dueCount: 2,
  advance: '3000.00',
  advanceCount: 1,
  openingBalance: '-2000.00',
  purchasedAmount: '454000.00',
  paidAmount: '299000.00',
};
const totalsApi = { [`GET ${B}/suppliers/summary`]: () => json(200, summary) };

describe('all suppliers together', () => {
  const card = (label: string) => screen.getByText(label).closest('article')!;

  it('shows the total due, purchased, paid, advance and opening due above the list', async () => {
    mockApi({ [`GET ${B}/suppliers`]: () => json(200, page([supplier()])), ...totalsApi });
    const { container } = renderInBusiness(
      <SuppliersList slug="example-cement" businessId={BID} />,
      { me: managerMe },
    );
    expect(await screen.findByText('৳1,56,000')).toBeInTheDocument();
    expect(card('Total due to suppliers')).toHaveTextContent('৳1,56,000');
    expect(card('Total due to suppliers')).toHaveTextContent('Owed to 2 of 4 suppliers');
    expect(card('Total purchased')).toHaveTextContent('৳4,54,000');
    expect(card('Total paid')).toHaveTextContent('৳2,99,000');
    expect(card('Advance paid')).toHaveTextContent('৳3,000');
    expect(card('Advance paid')).toHaveTextContent('With 1 supplier');
    // An opening advance is named, not shown as a bare minus.
    expect(card('Opening due')).toHaveTextContent('৳2,000Advance');
    await expectNoA11yViolations(container);
  });

  it('Bangla shows its own digits in the count too', async () => {
    mockApi({ [`GET ${B}/suppliers`]: () => json(200, page([supplier()])), ...totalsApi });
    renderInBusiness(<SuppliersList slug="example-cement" businessId={BID} />, {
      me: managerMe,
      locale: 'bn',
    });
    expect(await screen.findByText('৪ জনের মধ্যে ২ জনের কাছে বাকি')).toBeInTheDocument();
  });

  it('without supplier.due.view there are no cards and nothing is asked for', async () => {
    const { calls } = mockApi({
      [`GET ${B}/suppliers`]: () => json(200, page([supplier({}, false)])),
      ...totalsApi,
    });
    renderInBusiness(<SuppliersList slug="example-cement" businessId={BID} />, {
      me: meWith(['supplier.view']),
    });
    await screen.findByRole('rowheader', { name: /Akij Cement/ });
    expect(screen.queryByText('Total due to suppliers')).not.toBeInTheDocument();
    expect(calls.some((call) => call.path.endsWith('/summary'))).toBe(false);
  });

  it('the list still works when the totals cannot be read', async () => {
    mockApi({
      [`GET ${B}/suppliers`]: () => json(200, page([supplier()])),
      [`GET ${B}/suppliers/summary`]: () => json(500, { statusCode: 500 }),
    });
    renderInBusiness(<SuppliersList slug="example-cement" businessId={BID} />, { me: managerMe });
    expect(await screen.findByRole('rowheader', { name: /Akij Cement/ })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

describe('<SuppliersList>', () => {
  it('manager (supplier.due.view): due column, "no limit", principal badge, add button, search box', async () => {
    mockApi({ [`GET ${B}/suppliers`]: () => json(200, page([supplier()])) });
    renderInBusiness(<SuppliersList slug="example-cement" businessId={BID} />, { me: managerMe });
    expect(await screen.findByRole('columnheader', { name: 'Current due' })).toBeInTheDocument();
    const row = screen.getByRole('rowheader', { name: /Akij Cement/ }).closest('tr')!;
    expect(row).toHaveTextContent('৳94,000');
    expect(row).toHaveTextContent('No limit');
    expect(screen.getByText('Principal supplier')).toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'New supplier' })).toBeInTheDocument();
  });

  it('view only (no supplier.due.view, no supplier.manage): no due column, no add button', async () => {
    mockApi({ [`GET ${B}/suppliers`]: () => json(200, page([supplier({}, false)])) });
    renderInBusiness(<SuppliersList slug="example-cement" businessId={BID} />, {
      me: meWith(['supplier.view']),
    });
    await screen.findByRole('rowheader', { name: /Akij Cement/ });
    expect(screen.queryByRole('columnheader', { name: 'Current due' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /New/ })).not.toBeInTheDocument();
  });

  it('search by name, phone or code goes to the API from the URL; paging', async () => {
    nav.search = 'search=akij&page=2';
    const { calls } = mockApi({
      [`GET ${B}/suppliers`]: () => json(200, { ...page([supplier()], 12), page: 2 }),
    });
    renderInBusiness(<SuppliersList slug="example-cement" businessId={BID} />, { me: managerMe });
    await screen.findByRole('rowheader', { name: /Akij Cement/ });
    expect(calls.map((call) => call.url)).toContain(
      '/api/v1/b/example-cement/suppliers?search=akij&page=2',
    );
  });
});

describe('<SupplierForm> create', () => {
  it('manager: name required; opening due (negative = advance) and credit limit sent as strings', async () => {
    const { calls } = mockApi({
      [`POST ${B}/suppliers`]: () => json(201, supplier({ id: 's9' })),
    });
    renderInBusiness(<SupplierForm slug="example-cement" businessId={BID} />, { me: managerMe });
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(screen.getByLabelText('Name (English)')).toHaveAccessibleDescription(
      /This field is required/,
    );
    expect(calls).toHaveLength(0);

    await userEvent.type(screen.getByLabelText('Name (English)'), 'BSRM Steel');
    await userEvent.type(screen.getByLabelText('Opening due'), '-5000');
    expect(screen.getByText('Advance')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Credit limit'), '5,00,000');
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(calls[0]!.body).toEqual({
      nameEn: 'BSRM Steel',
      openingBalance: '-5000',
      creditLimit: '500000',
    });
    expect(nav.push).toHaveBeenCalledWith('/b/example-cement/suppliers/s9?saved=created');
  });
});

describe('<SupplierForm> edit', () => {
  it('manager (no supplier.balance.edit): balances read-only, no request button (no entityType support)', async () => {
    const { calls } = mockApi({ [`PATCH ${B}/suppliers/s1`]: () => json(200, supplier()) });
    renderInBusiness(
      <SupplierForm slug="example-cement" businessId={BID} supplier={supplier()} />,
      { me: managerMe },
    );
    expect(screen.getByText('Changing these needs owner-level permission.')).toBeInTheDocument();
    expect(screen.getByLabelText('Opening due')).toHaveAttribute('readonly');
    expect(screen.queryByRole('button', { name: 'Request a correction' })).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Phone'), '01700000000');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(calls[0]!.body).toEqual({ phone: '01700000000' });
  });

  it('owner: changing the credit limit needs a reason', async () => {
    const { calls } = mockApi({ [`PATCH ${B}/suppliers/s1`]: () => json(200, supplier()) });
    renderInBusiness(
      <SupplierForm
        slug="example-cement"
        businessId={BID}
        supplier={supplier({ creditLimit: '50000.00' })}
      />,
      { me: ownerMe },
    );
    await userEvent.clear(screen.getByLabelText('Credit limit'));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByLabelText('Reason for the change')).toHaveAccessibleDescription(/Write why/);
    expect(calls).toHaveLength(0);
    await userEvent.type(screen.getByLabelText('Reason for the change'), 'limit removed by owner');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(calls[0]!.body).toEqual({ creditLimit: null, reason: 'limit removed by owner' });
  });
});

describe('<SupplierDetail>', () => {
  it('view only: no KPI cards; no deactivate button', async () => {
    mockApi({ [`GET ${B}/suppliers/s1`]: () => json(200, supplier({}, false)) });
    renderInBusiness(<SupplierDetail slug="example-cement" businessId={BID} id="s1" />, {
      me: meWith(['supplier.view']),
    });
    await screen.findByRole('heading', { name: 'Akij Cement' });
    expect(screen.queryByText('Ledger Balance')).not.toBeInTheDocument();
    expect(screen.queryByText('Credit limit')).not.toBeInTheDocument();
    expect(screen.queryByText('Available balance')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Actions for Akij Cement' }),
    ).not.toBeInTheDocument();
  });

  it('owner, no credit limit: shows Ledger Balance and Credit limit ("No limit") but no Available balance card', async () => {
    mockApi({
      [`GET ${B}/suppliers/s1`]: () =>
        json(200, { ...supplier(), availableCredit: null, creditUsagePercent: null }),
    });
    renderInBusiness(<SupplierDetail slug="example-cement" businessId={BID} id="s1" />, {
      me: ownerMe,
    });
    await screen.findByRole('heading', { name: 'Akij Cement' });
    expect(screen.getByText('Ledger Balance')).toBeInTheDocument();
    expect(screen.getByText('Credit limit')).toBeInTheDocument();
    expect(screen.getByText('No limit')).toBeInTheDocument();
    expect(screen.queryByText('Available balance')).not.toBeInTheDocument();
    // Purchased + Paid are rows in the Account section now, not big KPI cards.
    expect(screen.getByText('Purchased')).toBeInTheDocument();
    expect(screen.getByText('Paid')).toBeInTheDocument();
  });

  it('owner, with credit limit: Available balance card shows the figure and the usage percent', async () => {
    mockApi({
      [`GET ${B}/suppliers/s1`]: () =>
        json(
          200,
          supplier({
            currentBalance: '94000.00',
            creditLimit: '500000.00',
            availableCredit: '406000.00',
            creditUsagePercent: '18.8',
          }),
        ),
    });
    renderInBusiness(<SupplierDetail slug="example-cement" businessId={BID} id="s1" />, {
      me: ownerMe,
    });
    await screen.findByRole('heading', { name: 'Akij Cement' });
    expect(screen.getByText('Available balance')).toBeInTheDocument();
    expect(screen.getByText('৳4,06,000')).toBeInTheDocument();
    expect(screen.getByText('Used 18.8%')).toBeInTheDocument();
    // Credit limit card has the figure, not "No limit".
    expect(screen.queryByText('No limit')).not.toBeInTheDocument();
    expect(screen.getByText('৳5,00,000')).toBeInTheDocument();
  });

  it('owner, right at the limit: the card says buying on credit is off', async () => {
    mockApi({
      [`GET ${B}/suppliers/s1`]: () =>
        json(
          200,
          supplier({
            currentBalance: '500000.00',
            creditLimit: '500000.00',
            availableCredit: '0.00',
            creditUsagePercent: '100.0',
          }),
        ),
    });
    renderInBusiness(<SupplierDetail slug="example-cement" businessId={BID} id="s1" />, {
      me: ownerMe,
    });
    await screen.findByRole('heading', { name: 'Akij Cement' });
    expect(screen.getByText('Buying on credit is off · the limit is reached')).toBeInTheDocument();
    expect(screen.queryByText(/Used /)).not.toBeInTheDocument();
  });

  it('owner, over the limit (historical): same off line names the overshoot', async () => {
    mockApi({
      [`GET ${B}/suppliers/s1`]: () =>
        json(
          200,
          supplier({
            currentBalance: '550000.00',
            creditLimit: '500000.00',
            availableCredit: '-50000.00',
            creditUsagePercent: '110.0',
          }),
        ),
    });
    renderInBusiness(<SupplierDetail slug="example-cement" businessId={BID} id="s1" />, {
      me: ownerMe,
    });
    await screen.findByRole('heading', { name: 'Akij Cement' });
    expect(
      screen.getByText('Buying on credit is off · ৳50,000 over the limit'),
    ).toBeInTheDocument();
  });

  it('owner: pay the supplier opens a modal and shows a notice; only this entry refreshed', async () => {
    const { calls } = mockApi({
      [`GET ${B}/suppliers/s1`]: () => json(200, supplier()),
      [`GET ${B}/supplier-payment-methods`]: () => json(200, { items: ['cash', 'bkash'] }),
      [`POST ${B}/supplier-payments`]: () => json(201, { id: 'sp9' }),
    });
    const { invalidate } = renderInBusiness(
      <SupplierDetail slug="example-cement" businessId={BID} id="s1" />,
      { me: ownerMe },
    );
    await screen.findByRole('heading', { name: 'Akij Cement' });
    expect(screen.getByText('৳94,000')).toHaveClass('font-semibold');

    await clickMoreItem('Pay a supplier');
    const dialog = screen.getByRole('dialog', { name: 'Pay a supplier' });
    await userEvent.type(within(dialog).getByLabelText('Amount'), '20000');
    await userEvent.selectOptions(within(dialog).getByLabelText('Method'), 'cash');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('The payment was saved.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(calls.find((c) => c.method === 'POST')!.body).toMatchObject({ supplierId: 's1' });
    expect(invalidate.mock.calls.map(([f]) => f?.queryKey)).toContainEqual([
      'dealership',
      BID,
      'suppliers',
    ]);
  });

  it('owner deactivates with reason; only suppliers, the fund position and the combined report refreshed', async () => {
    const { calls } = mockApi({
      [`GET ${B}/suppliers/s1`]: () => json(200, supplier()),
      [`PATCH ${B}/suppliers/s1`]: () => json(200, supplier({ isActive: false })),
    });
    const { invalidate } = renderInBusiness(
      <SupplierDetail slug="example-cement" businessId={BID} id="s1" />,
      { me: ownerMe },
    );
    await clickMoreItem('Deactivate');
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Reason for the change'), 'no longer used');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Deactivate' }));
    expect(await screen.findByText('Status saved.')).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'PATCH')!.body).toEqual({
      isActive: false,
      reason: 'no longer used',
    });
    expect(invalidate.mock.calls.map(([f]) => f?.queryKey)).toEqual([
      ['dealership', BID, 'suppliers'],
      ['dealership', BID, 'fundPosition'],
      ['dealership', BID, 'reportsCombined'],
    ]);
  });
});

describe('row Details and Actions (suppliers)', () => {
  const routes = { [`GET ${B}/suppliers`]: () => json(200, page([supplier()])) };

  it('manager (supplier.manage, no supplier.deactivate): Details link and an Actions menu with Edit only', async () => {
    mockApi(routes);
    renderInBusiness(<SuppliersList slug="example-cement" businessId={BID} />, { me: managerMe });
    expect(await screen.findByRole('link', { name: 'Details of Akij Cement' })).toHaveAttribute(
      'href',
      `${B}/suppliers/s1`,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Akij Cement' }));
    expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute(
      'href',
      `${B}/suppliers/s1/edit`,
    );
    expect(screen.queryByRole('button', { name: 'Deactivate' })).not.toBeInTheDocument();
  });

  it('view only: no Actions menu', async () => {
    mockApi(routes);
    renderInBusiness(<SuppliersList slug="example-cement" businessId={BID} />, {
      me: meWith(['supplier.view']),
    });
    await screen.findByRole('link', { name: 'Details of Akij Cement' });
    expect(
      screen.queryByRole('button', { name: 'Actions for Akij Cement' }),
    ).not.toBeInTheDocument();
  });

  it('is in Bengali and has no basic a11y violations', async () => {
    mockApi(routes);
    const { container } = renderInBusiness(
      <SuppliersList slug="example-cement" businessId={BID} />,
      { me: ownerMe, locale: 'bn' },
    );
    await screen.findByRole('rowheader', { name: /Akij Cement/ });
    await expectNoA11yViolations(container);
  });
});

describe('API error codes in the supplier form', () => {
  it('server-side name too long shown above the form', async () => {
    mockApi({ [`POST ${B}/suppliers`]: () => apiError(400, 'NAME_EN_TOO_LONG') });
    renderInBusiness(<SupplierForm slug="example-cement" businessId={BID} />, { me: managerMe });
    await userEvent.type(screen.getByLabelText('Name (English)'), 'A very long name');
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});
