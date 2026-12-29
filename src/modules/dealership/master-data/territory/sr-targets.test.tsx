import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@/core/auth/types';
import { business, managerMe } from '../../../../../test/fixtures/me';
import { apiError, json, mockApi, renderInBusiness } from '../../../../../test/settings-utils';
import { expectNoA11yViolations } from '../../../../../test/utils';
import type { SrMonth, SrPerformancePage } from '../types';
import { MySrMonthPanel, SrTargetsPanel } from './sr-targets-panel';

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

const karim = (overrides: Partial<SrMonth> = {}): SrMonth => ({
  user: { id: 'u3', name: 'Karim' },
  target: {
    salesTarget: '120000.00',
    collectionTarget: '80000.00',
    note: 'Eid push',
    version: 2,
    updatedBy: { id: 'u1', name: 'Manager' },
    updatedAt: '2026-12-29T08:00:00.000Z',
  },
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
    mockApi({ [`GET ${B}/sr-performance`]: () => json(200, pageOf([karim(), rahim])) });
    const { container } = renderInBusiness(
      <SrTargetsPanel slug="example-cement" businessId={BID} />,
      { me: meWith(MANAGER) },
    );
    const row = (await screen.findByRole('rowheader', { name: 'Karim' })).closest('tr')!;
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
    // No target: the amount alone and no bar.
    const other = screen.getByRole('rowheader', { name: 'Rahim' }).closest('tr')!;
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
      [`GET ${B}/sr-performance`]: () => json(200, pageOf([karim(), rahim])),
      [`PUT ${B}/sr-targets`]: () => json(200, { month: '2026-12', ...rahim }),
    });
    const { invalidate } = renderInBusiness(
      <SrTargetsPanel slug="example-cement" businessId={BID} />,
      { me: meWith(MANAGER) },
    );
    await userEvent.click(await screen.findByRole('button', { name: "Set Rahim's target" }));
    const dialog = screen.getByRole('dialog', { name: "Rahim's targets for December 2026" });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(within(dialog).getAllByText('This field is required.')).toHaveLength(2);
    await userEvent.type(within(dialog).getByLabelText(/Sales target/), '50000');
    expect(within(dialog).getByText('50 thousand taka')).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText(/Collection target/), '40000');
    await userEvent.dblClick(within(dialog).getByRole('button', { name: 'Save' }));
    const puts = calls.filter((c) => c.method === 'PUT');
    expect(puts).toHaveLength(1);
    expect(puts[0]!.body).toEqual({
      userId: 'u4',
      month: '2026-12',
      salesTarget: '50000',
      collectionTarget: '40000',
    });
    expect(await screen.findByText("Rahim's targets saved.")).toBeInTheDocument();
    expect(invalidate.mock.calls.map((c) => JSON.stringify(c[0]?.queryKey))).toEqual([
      JSON.stringify(['dealership', BID, 'srPerformance']),
    ]);
  });

  it('a change starts from the saved targets; a refused one shows under its field', async () => {
    mockApi({
      [`GET ${B}/sr-performance`]: () => json(200, pageOf([karim()])),
      [`PUT ${B}/sr-targets`]: () =>
        apiError(400, 'VALIDATION_FAILED', undefined, [
          { field: 'salesTarget', code: 'SALES_TARGET_INVALID' },
        ]),
    });
    renderInBusiness(<SrTargetsPanel slug="example-cement" businessId={BID} />, {
      me: meWith(MANAGER),
    });
    await userEvent.click(await screen.findByRole('button', { name: "Set Karim's target" }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByLabelText(/Sales target/)).toHaveValue('120000');
    expect(within(dialog).getByLabelText('Note')).toHaveValue('Eid push');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await within(dialog).findByLabelText(/Sales target/)).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(within(dialog).getByLabelText(/Collection target/)).not.toHaveAttribute('aria-invalid');
  });

  it('read only without sr.target.manage; no due column without the field', async () => {
    const { dueAmount: _d, dueCustomerCount: _c, ...noDue } = karim();
    mockApi({ [`GET ${B}/sr-performance`]: () => json(200, pageOf([noDue])) });
    renderInBusiness(<SrTargetsPanel slug="example-cement" businessId={BID} />, {
      me: meWith(['customer.view', 'sr.performance.view']),
    });
    await screen.findByRole('rowheader', { name: 'Karim' });
    expect(screen.queryByRole('button', { name: /target/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Due now' })).not.toBeInTheDocument();
  });
});

describe('<MySrMonthPanel>', () => {
  it('a salesman sees their own month', async () => {
    const { calls } = mockApi({
      [`GET ${B}/sr-performance/me`]: () => json(200, { month: '2026-12', ...karim() }),
    });
    const { container } = renderInBusiness(
      <MySrMonthPanel slug="example-cement" businessId={BID} />,
      { me: meWith(['customer.view', 'customer.due.view']) },
    );
    expect(await screen.findByRole('heading', { name: 'My month' })).toBeInTheDocument();
    expect(screen.getByText('Eid push')).toBeInTheDocument();
    expect(
      screen.getByRole('progressbar', { name: 'Karim: collection target reached' }),
    ).toHaveAttribute('aria-valuenow', '1');
    expect(screen.getByRole('link', { name: 'My customers and their dues' })).toHaveAttribute(
      'href',
      '/b/example-cement/customers',
    );
    expect(calls[0]!.url).toBe('/api/v1/b/example-cement/sr-performance/me');
    await expectNoA11yViolations(container);
  });

  it('says so when no target is set', async () => {
    mockApi({
      [`GET ${B}/sr-performance/me`]: () =>
        json(200, { month: '2026-12', ...karim({ target: null, salesProgress: null }) }),
    });
    renderInBusiness(<MySrMonthPanel slug="example-cement" businessId={BID} />, {
      me: meWith(['customer.view']),
    });
    expect(
      await screen.findByRole('heading', { name: 'My month (no target set yet)' }),
    ).toBeInTheDocument();
  });
});
