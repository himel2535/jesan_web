import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@/core/auth/types';
import { business, managerMe } from '../../../../../test/fixtures/me';
import { apiError, json, mockApi, renderInBusiness } from '../../../../../test/settings-utils';
import { expectNoA11yViolations } from '../../../../../test/utils';
import type { SrMonth, SrPerformancePage } from '../types';
import { SrTargetsPanel } from './sr-targets-panel';

const nav = vi.hoisted(() => ({ search: '', replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: nav.replace,
    push: vi.fn(),
    back: vi.fn(),
    prefetch: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => '/b/example-cement/customers/targets',
  useSearchParams: () => new URLSearchParams(nav.search),
}));
beforeEach(() => {
  nav.search = '';
  nav.replace.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

const BID = 'b1';
const B = '/b/example-cement';
const meWith = (permissions: string[]): Me => ({
  ...managerMe,
  businesses: [business({ permissions })],
});
const MANAGER = ['customer.view', 'sr.performance.view', 'sr.target.manage', 'customer.due.view'];

/** Bags (whole) and tons (three decimals), as a business selling both. */
const UNITS = {
  [`GET ${B}/product-units`]: () =>
    json(200, {
      defaultUnitKey: 'bag',
      items: [
        { key: 'bag', nameEn: 'Bag', nameBn: 'বস্তা', decimals: 0 },
        { key: 'ton', nameEn: 'Ton', nameBn: 'টন', decimals: 3 },
      ],
    }),
};

const karim = (overrides: Partial<SrMonth> = {}): SrMonth => ({
  user: { id: 'u3', name: 'Karim' },
  target: {
    quantities: [{ unitKey: 'bag', quantity: '500' }],
    salesTarget: '120000.00',
    collectionTarget: '80000.00',
    note: 'Eid push',
    version: 2,
    updatedBy: { id: 'u1', name: 'Manager' },
    updatedAt: '2026-12-29T08:00:00.000Z',
  },
  units: [{ unitKey: 'bag', target: '500', delivered: '12', progress: 2 }],
  salesAmount: '6000.00',
  salesProgress: 5,
  collectionAmount: '1500.00',
  collectionProgress: 1,
  customerCount: 3,
  dueAmount: '5500.00',
  dueCustomerCount: 1,
  ...overrides,
});
const rahim: SrMonth = {
  ...karim({ user: { id: 'u4', name: 'Rahim' }, target: null }),
  salesProgress: null,
  collectionProgress: null,
  salesAmount: '2000.00',
  units: [{ unitKey: 'bag', target: null, delivered: '4', progress: null }],
};
const pageOf = (items: SrMonth[]): SrPerformancePage => ({
  month: '2026-12',
  items,
  page: 1,
  pageSize: 10,
  total: items.length,
});

describe('<SrTargetsPanel>', () => {
  it('each salesman: achieved of target with the API’s percent, customers and dues', async () => {
    mockApi({ ...UNITS, [`GET ${B}/sr-performance`]: () => json(200, pageOf([karim(), rahim])) });
    const { container } = renderInBusiness(
      <SrTargetsPanel slug="example-cement" businessId={BID} />,
      { me: meWith(MANAGER) },
    );
    const row = (await screen.findByRole('rowheader', { name: 'Karim' })).closest('tr')!;
    // The main target, in bags, first.
    expect(await within(row).findByText('12 of 500 Bag')).toBeInTheDocument();
    expect(
      within(row).getByRole('progressbar', { name: 'Karim: Bag target reached' }),
    ).toHaveAttribute('aria-valuenow', '2');
    expect(row).toHaveTextContent('৳6,000');
    expect(row).toHaveTextContent('of ৳1,20,000');
    expect(
      within(row).getByRole('progressbar', { name: 'Karim: sales target reached' }),
    ).toHaveAttribute('aria-valuenow', '5');
    expect(row).toHaveTextContent('৳5,500');
    expect(row).toHaveTextContent('1 owing');
    expect(within(row).getByRole('link', { name: "Karim's customers and dues" })).toHaveAttribute(
      'href',
      '/b/example-cement/customers?sr=u3',
    );
    // No target: what was delivered alone and no bar.
    const other = screen.getByRole('rowheader', { name: 'Rahim' }).closest('tr')!;
    expect(other).toHaveTextContent('4 Bag');
    expect(within(other).queryByRole('progressbar')).not.toBeInTheDocument();
    expect(within(other).getByRole('button', { name: "Set Rahim's target" })).toHaveTextContent(
      'Set target',
    );
    expect(screen.getByLabelText('Month')).toHaveValue('2026-12');
    await expectNoA11yViolations(container);
  });

  it('the month lives in the URL and is sent to the API', async () => {
    nav.search = 'month=2026-11';
    const { calls } = mockApi({
      ...UNITS,
      [`GET ${B}/sr-performance`]: () => json(200, { ...pageOf([karim()]), month: '2026-11' }),
    });
    renderInBusiness(<SrTargetsPanel slug="example-cement" businessId={BID} />, {
      me: meWith(MANAGER),
    });
    await screen.findByRole('rowheader', { name: 'Karim' });
    expect(calls[0]!.url).toBe('/api/v1/b/example-cement/sr-performance?month=2026-11&page=1');
    // A native month picker sets the whole value at once.
    fireEvent.change(screen.getByLabelText('Month'), { target: { value: '2026-10' } });
    expect(nav.replace).toHaveBeenLastCalledWith(
      '/b/example-cement/customers/targets?month=2026-10',
      { scroll: false },
    );
  });

  it('sets a target for the month on screen and refreshes the list', async () => {
    const { calls } = mockApi({
      ...UNITS,
      [`GET ${B}/sr-performance`]: () => json(200, pageOf([karim(), rahim])),
      [`PUT ${B}/sr-targets`]: () => json(200, { month: '2026-12', ...rahim }),
    });
    const { invalidate } = renderInBusiness(
      <SrTargetsPanel slug="example-cement" businessId={BID} />,
      { me: meWith(MANAGER) },
    );
    await userEvent.click(await screen.findByRole('button', { name: "Set Rahim's target" }));
    const dialog = screen.getByRole('dialog', { name: "Rahim's targets for December 2026" });
    // Nothing at all is refused before sending.
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(within(dialog).getByText('Set a target in a unit or in taka.')).toBeInTheDocument();
    // Bags are whole; tons take decimals.
    const bags = await within(dialog).findByLabelText('Bag to deliver');
    expect(bags).toHaveAccessibleDescription('Whole Bag only.');
    await userEvent.type(bags, '2.5');
    await userEvent.type(within(dialog).getByLabelText('Ton to deliver'), '1.25');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(bags).toHaveAttribute('aria-invalid', 'true');
    expect(within(dialog).getByLabelText('Ton to deliver')).not.toHaveAttribute('aria-invalid');
    expect(calls.some((c) => c.method === 'PUT')).toBe(false);
    await userEvent.clear(bags);
    await userEvent.type(bags, '৩০০');
    // Taka is optional: only the sales target here.
    await userEvent.type(within(dialog).getByLabelText(/Sales target/), '50000');
    expect(within(dialog).getByText('50 thousand taka')).toBeInTheDocument();
    await userEvent.dblClick(within(dialog).getByRole('button', { name: 'Save' }));
    const puts = calls.filter((c) => c.method === 'PUT');
    expect(puts).toHaveLength(1);
    expect(puts[0]!.body).toEqual({
      userId: 'u4',
      month: '2026-12',
      quantities: [
        { unitKey: 'bag', quantity: '300' },
        { unitKey: 'ton', quantity: '1.25' },
      ],
      salesTarget: '50000',
    });
    expect(await screen.findByText("Rahim's targets saved.")).toBeInTheDocument();
    expect(invalidate.mock.calls.map((c) => JSON.stringify(c[0]?.queryKey))).toEqual([
      JSON.stringify(['dealership', BID, 'srPerformance']),
    ]);
  });

  it('a change starts from the saved targets; a refused one shows under its field', async () => {
    mockApi({
      ...UNITS,
      [`GET ${B}/sr-performance`]: () => json(200, pageOf([karim()])),
      [`PUT ${B}/sr-targets`]: () => apiError(400, 'QUANTITY_INVALID', 'quantities.0.quantity'),
    });
    renderInBusiness(<SrTargetsPanel slug="example-cement" businessId={BID} />, {
      me: meWith(MANAGER),
    });
    await userEvent.click(await screen.findByRole('button', { name: "Set Karim's target" }));
    const dialog = screen.getByRole('dialog');
    expect(await within(dialog).findByLabelText('Bag to deliver')).toHaveValue('500');
    expect(within(dialog).getByLabelText('Ton to deliver')).toHaveValue('');
    expect(within(dialog).getByLabelText(/Sales target/)).toHaveValue('120000');
    expect(within(dialog).getByLabelText('Note')).toHaveValue('Eid push');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    // The API's `quantities.0` is the first unit sent: bags.
    expect(await within(dialog).findByLabelText('Bag to deliver')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(within(dialog).getByLabelText(/Sales target/)).not.toHaveAttribute('aria-invalid');
  });

  it('read only without sr.target.manage; no due column without the field', async () => {
    const { dueAmount: _d, dueCustomerCount: _c, ...noDue } = karim();
    mockApi({ ...UNITS, [`GET ${B}/sr-performance`]: () => json(200, pageOf([noDue])) });
    renderInBusiness(<SrTargetsPanel slug="example-cement" businessId={BID} />, {
      me: meWith(['customer.view', 'sr.performance.view']),
    });
    await screen.findByRole('rowheader', { name: 'Karim' });
    expect(screen.queryByRole('button', { name: /target/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Due now' })).not.toBeInTheDocument();
  });
});
