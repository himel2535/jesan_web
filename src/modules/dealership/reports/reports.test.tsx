import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@/core/auth/types';
import { businessToday, formatDate } from '@/core/i18n/format';
import { OWNER_PERMISSIONS, business, managerMe } from '../../../../test/fixtures/me';
import { json, mockApi, renderInBusiness } from '../../../../test/settings-utils';
import { expectNoA11yViolations } from '../../../../test/utils';
import { CollectionsReport } from './collections-report';
import { DuesReport } from './dues-report';
import { SalesReport } from './sales-report';
import { readReportRange, shiftMonth } from './report-range';
import { currentFiscalYearRange, fiscalYearOf } from '../fiscal-period';
import {
  B,
  BID,
  collectionsReportResponse,
  duesReportResponse,
  salesReportResponse,
} from './fixtures';

const nav = vi.hoisted(() => ({
  search: '',
  replace: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/b/example-cement/reports/sales',
  useSearchParams: () => new URLSearchParams(nav.search),
  useRouter: () => ({ replace: nav.replace }),
}));
beforeEach(() => {
  nav.search = '';
  nav.replace.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

const meWith = (permissions: string[]): Me => ({
  ...managerMe,
  businesses: [business({ permissions })],
});

describe('<SalesReport>', () => {
  it('shows the day groups localized (not the raw API date), with totals and pagination', async () => {
    mockApi({
      [`GET ${B}/reports/sales`]: () => json(200, salesReportResponse({ total: 25 })),
    });
    const { container } = renderInBusiness(<SalesReport slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    const localizedDay = formatDate('2026-11-19T00:00:00+06:00', 'en');
    expect(await screen.findByText(localizedDay)).toBeInTheDocument();
    expect(screen.queryByText('2026-11-19')).not.toBeInTheDocument();
    expect(screen.getByRole('row', { name: /Total/ })).toHaveTextContent('৳1,20,000'); // footer
    expect(screen.getByRole('link', { name: 'Page 2' })).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('switching groupBy writes to the URL and resets the page', async () => {
    nav.search = 'page=2';
    mockApi({ [`GET ${B}/reports/sales`]: () => json(200, salesReportResponse()) });
    renderInBusiness(<SalesReport slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    await screen.findByRole('row', { name: /Total/ });
    await userEvent.selectOptions(screen.getByLabelText('Group by'), 'customer');
    expect(nav.replace).toHaveBeenLastCalledWith(
      '/b/example-cement/reports/sales?groupBy=customer',
      { scroll: false },
    );
  });
});

describe('<SalesReport> opening balance row', () => {
  const withOpening = () =>
    salesReportResponse({
      // 120000 of deliveries + the typed months = the total; the row makes it add up.
      totalAmount: '140000.00',
      totalQuantity: '230',
      opening: { amount: '20000.00', quantity: '30' },
    });

  it('shows the typed months as one row above the others, so the rows add up to the total', async () => {
    mockApi({ [`GET ${B}/reports/sales`]: () => json(200, withOpening()) });
    const { container } = renderInBusiness(<SalesReport slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    const row = await screen.findByRole('row', { name: /Opening Balance/ });
    expect(row).toHaveTextContent('৳20,000');
    expect(row).toHaveTextContent('30');
    const rows = screen.getAllByRole('row');
    // Header, then the opening row before the day rows.
    expect(rows[1]).toBe(row);
    expect(screen.getByRole('row', { name: /Total/ })).toHaveTextContent('৳1,40,000');
    await expectNoA11yViolations(container);
  });

  it('is on the first page only', async () => {
    nav.search = 'page=2';
    mockApi({ [`GET ${B}/reports/sales`]: () => json(200, { ...withOpening(), page: 2 }) });
    renderInBusiness(<SalesReport slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    await screen.findByRole('row', { name: /Total/ });
    expect(screen.queryByRole('row', { name: /Opening Balance/ })).not.toBeInTheDocument();
  });

  it('shows no such row when the window holds no typed month', async () => {
    mockApi({
      [`GET ${B}/reports/sales`]: () => json(200, salesReportResponse({ opening: null })),
    });
    renderInBusiness(<SalesReport slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    await screen.findByRole('row', { name: /Total/ });
    expect(screen.queryByRole('row', { name: /Opening Balance/ })).not.toBeInTheDocument();
  });

  it('a window of typed months only still shows the table, not "nothing here"', async () => {
    mockApi({
      [`GET ${B}/reports/sales`]: () =>
        json(
          200,
          salesReportResponse({
            items: [],
            total: 0,
            totalAmount: '20000.00',
            totalQuantity: '30',
            opening: { amount: '20000.00', quantity: '30' },
          }),
        ),
    });
    renderInBusiness(<SalesReport slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    expect(await screen.findByRole('row', { name: /Opening Balance/ })).toBeInTheDocument();
    expect(screen.queryByText('Nothing in this range')).not.toBeInTheDocument();
  });
});

describe('<SalesReport> lines', () => {
  const lineResponse = () =>
    salesReportResponse({
      groupBy: 'transaction',
      items: ['Cement Bag', 'Bulk Cement'].map((nameEn, index) => ({
        key: `i${String(index)}`,
        label: 'DEL-0001',
        code: 'DEL-0001',
        date: '2026-11-03',
        customer: { id: 'cu1', code: 'C-00001', nameEn: 'Sample Store One', nameBn: null },
        product: {
          id: `p${String(index)}`,
          code: `P-0${String(index)}`,
          nameEn,
          nameBn: null,
          unitKey: 'bag',
        },
        quantity: index === 0 ? '50' : '5',
        unitPrice: index === 0 ? '600.00' : '10000.00',
        amount: index === 0 ? '30000.00' : '50000.00',
      })),
      totalQuantity: '55',
      totalAmount: '80000.00',
    });

  it('opens on one line per product of each delivery, each with its unit price', async () => {
    const api = mockApi({ [`GET ${B}/reports/sales`]: () => json(200, lineResponse()) });
    const { container } = renderInBusiness(<SalesReport slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    const row = await screen.findByRole('row', { name: /Bulk Cement/ });
    expect(row).toHaveTextContent('৳10,000');
    expect(row).toHaveTextContent('৳50,000');
    expect(screen.getByRole('row', { name: /Cement Bag/ })).toHaveTextContent('৳600');
    expect(screen.getByRole('columnheader', { name: 'Unit price' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Product' })).toBeInTheDocument();
    expect(screen.getByLabelText('Group by')).toHaveValue('transaction');
    expect(api.calls.find((c) => c.path === `${B}/reports/sales`)!.url).toContain(
      'groupBy=transaction',
    );
    expect(screen.getByRole('row', { name: /Total/ })).toHaveTextContent('৳80,000');
    await expectNoA11yViolations(container);
  });

  it('a grouped view has no unit price column', async () => {
    nav.search = 'groupBy=date';
    mockApi({ [`GET ${B}/reports/sales`]: () => json(200, salesReportResponse()) });
    renderInBusiness(<SalesReport slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    await screen.findByRole('row', { name: /Total/ });
    expect(screen.queryByRole('columnheader', { name: 'Unit price' })).not.toBeInTheDocument();
  });
});

describe('report period toggle', () => {
  const today = businessToday();
  const month = today.slice(0, 7);
  const monthStart = `${month}-01`;
  const salesCalls = (calls: { path: string; url: string }[]) =>
    calls.filter((c) => c.path === `${B}/reports/sales`).map((c) => c.url);
  const renderSales = () =>
    renderInBusiness(<SalesReport slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });

  it('opens on this month, asks the API for 1st → today and shows the month to pick', async () => {
    const api = mockApi({ [`GET ${B}/reports/sales`]: () => json(200, salesReportResponse()) });
    const { container } = renderSales();
    await screen.findByRole('row', { name: /Total/ });
    expect(screen.getByRole('button', { name: 'Month' })).toHaveAttribute('aria-pressed', 'true');
    for (const name of ['Day', 'Fiscal year', 'All time', 'Custom dates']) {
      expect(screen.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'false');
    }
    expect(screen.getByLabelText('Year')).toHaveValue(month.slice(0, 4));
    expect(screen.queryByLabelText('From')).not.toBeInTheDocument();
    expect(salesCalls(api.calls)[0]).toContain(`from=${monthStart}&to=${today}`);
    await expectNoA11yViolations(container);
  });

  it('‹ goes to the previous month (any month, back to page 1) and asks for all of it', async () => {
    nav.search = 'page=3';
    mockApi({ [`GET ${B}/reports/sales`]: () => json(200, salesReportResponse()) });
    renderSales();
    await screen.findByRole('row', { name: /Total/ });
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(nav.replace).toHaveBeenLastCalledWith(
      `/b/example-cement/reports/sales?month=${shiftMonth(month, -1)}`,
      { scroll: false },
    );
  });

  it('a past month in the URL asks for the 1st to its last day', async () => {
    nav.search = 'month=2026-02';
    const api = mockApi({ [`GET ${B}/reports/sales`]: () => json(200, salesReportResponse()) });
    renderSales();
    await screen.findByRole('row', { name: /Total/ });
    expect(salesCalls(api.calls)[0]).toContain('from=2026-02-01&to=2026-02-28');
  });

  it('Day and Fiscal year go to the URL with the period they open on', async () => {
    mockApi({ [`GET ${B}/reports/sales`]: () => json(200, salesReportResponse()) });
    renderSales();
    await screen.findByRole('row', { name: /Total/ });
    await userEvent.click(screen.getByRole('button', { name: 'Fiscal year' }));
    expect(nav.replace).toHaveBeenLastCalledWith(
      `/b/example-cement/reports/sales?range=fiscalYear&fy=${String(fiscalYearOf(today))}`,
      { scroll: false },
    );
    await userEvent.click(screen.getByRole('button', { name: 'Day' }));
    expect(nav.replace).toHaveBeenLastCalledWith(
      `/b/example-cement/reports/sales?range=day&date=${today}`,
      { scroll: false },
    );
  });

  it('?range=fiscalYear asks for 1 July of this fiscal year to today', async () => {
    nav.search = 'range=fiscalYear';
    const api = mockApi({ [`GET ${B}/reports/sales`]: () => json(200, salesReportResponse()) });
    renderSales();
    await screen.findByRole('row', { name: /Total/ });
    const fy = currentFiscalYearRange(today);
    expect(fy.from.slice(5)).toBe('07-01');
    expect(salesCalls(api.calls)[0]).toContain(`from=${fy.from}&to=${today}`);
    expect(screen.getByRole('button', { name: 'Fiscal year' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('a day opens one line per delivery; the older ?range=today still means today', async () => {
    nav.search = 'range=today';
    const api = mockApi({ [`GET ${B}/reports/sales`]: () => json(200, salesReportResponse()) });
    renderSales();
    await screen.findByRole('row', { name: /Total/ });
    expect(salesCalls(api.calls)[0]).toContain(`from=${today}&to=${today}`);
    expect(salesCalls(api.calls)[0]).toContain('groupBy=transaction');
  });

  it('"All time" asks for the whole life of the business and drops "vs last period"', async () => {
    mockApi({ [`GET ${B}/reports/sales`]: () => json(200, salesReportResponse()) });
    renderSales();
    await screen.findByRole('row', { name: /Total/ });
    await userEvent.click(screen.getByRole('button', { name: 'All time' }));
    expect(nav.replace).toHaveBeenLastCalledWith('/b/example-cement/reports/sales?range=all', {
      scroll: false,
    });
  });

  it('?range=all reads from 2000-01-01 to today, with no comparison on the cards', async () => {
    nav.search = 'range=all';
    const api = mockApi({
      [`GET ${B}/reports/sales`]: () =>
        json(
          200,
          salesReportResponse({
            totalCount: 2,
            comparison: {
              from: '1973-01-01',
              to: '1999-12-31',
              totalAmount: '0.00',
              totalQuantity: '0',
              totalCount: 0,
              change: { totalAmount: null, totalQuantity: null, totalCount: null },
            },
          }),
        ),
    });
    renderSales();
    const amount = await screen.findByRole('article', { name: 'Total amount' });
    expect(salesCalls(api.calls)[0]).toContain(`from=2000-01-01&to=${today}`);
    expect(amount).not.toHaveTextContent('last period');
    expect(screen.getByRole('button', { name: 'All time' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText(/All time \(to /)).toBeInTheDocument();
    // From "All time", Month opens on this month, not on January 2000.
    await userEvent.click(screen.getByRole('button', { name: 'Month' }));
    expect(nav.replace).toHaveBeenLastCalledWith(`/b/example-cement/reports/sales?month=${month}`, {
      scroll: false,
    });
  });

  it('"Custom dates" starts from the window on screen and shows the date boxes', async () => {
    mockApi({ [`GET ${B}/reports/sales`]: () => json(200, salesReportResponse()) });
    renderSales();
    await screen.findByRole('row', { name: /Total/ });
    await userEvent.click(screen.getByRole('button', { name: 'Custom dates' }));
    expect(nav.replace).toHaveBeenLastCalledWith(
      `/b/example-cement/reports/sales?range=custom&from=${monthStart}&to=${today}`,
      { scroll: false },
    );
  });

  it('custom dates come from the URL, and editing one keeps the range custom', async () => {
    nav.search = 'range=custom&from=2026-11-01&to=2026-11-10';
    const api = mockApi({ [`GET ${B}/reports/sales`]: () => json(200, salesReportResponse()) });
    renderSales();
    await screen.findByRole('row', { name: /Total/ });
    expect(salesCalls(api.calls)[0]).toContain('from=2026-11-01&to=2026-11-10');
    expect(screen.getByLabelText('From')).toHaveValue('2026-11-01');
    expect(screen.getByLabelText('To')).toHaveValue('2026-11-10');
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-11-05' } });
    expect(nav.replace).toHaveBeenLastCalledWith(
      '/b/example-cement/reports/sales?range=custom&from=2026-11-01&to=2026-11-05',
      { scroll: false },
    );
  });

  it('a link with only from/to (a dashboard card) opens as custom on those dates', async () => {
    nav.search = 'from=2026-07-01&to=2026-11-30';
    const api = mockApi({ [`GET ${B}/reports/sales`]: () => json(200, salesReportResponse()) });
    renderSales();
    await screen.findByRole('row', { name: /Total/ });
    expect(screen.getByRole('button', { name: 'Custom dates' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(salesCalls(api.calls)[0]).toContain('from=2026-07-01&to=2026-11-30');
  });

  it('the Print link carries the period and grouping but not the page', async () => {
    nav.search = 'month=2026-02&groupBy=customer&page=2';
    mockApi({ [`GET ${B}/reports/sales`]: () => json(200, salesReportResponse()) });
    renderSales();
    await screen.findByRole('row', { name: /Total/ });
    expect(screen.getByRole('link', { name: 'Print this report' })).toHaveAttribute(
      'href',
      '/b/example-cement/reports/sales/print?month=2026-02&groupBy=customer',
    );
  });
});

describe('readReportRange', () => {
  const read = (search: string, today: string) =>
    readReportRange(new URLSearchParams(search), today);

  it('defaults to this month, cut at today', () => {
    expect(read('', '2026-12-08')).toEqual({
      range: 'month',
      month: '2026-12',
      from: '2026-12-01',
      to: '2026-12-08',
    });
  });

  it('a past month runs to its last day (leap years too), a future one is whole', () => {
    expect(read('month=2026-11', '2026-12-08')).toMatchObject({
      from: '2026-11-01',
      to: '2026-11-30',
    });
    expect(read('month=2028-02', '2028-03-01')).toMatchObject({ to: '2028-02-29' });
    expect(read('month=2027-01', '2026-12-08')).toMatchObject({ to: '2027-01-31' });
  });

  it('a day is that day; no date means today', () => {
    expect(read('range=day&date=2026-11-03', '2026-12-08')).toEqual({
      range: 'day',
      date: '2026-11-03',
      from: '2026-11-03',
      to: '2026-11-03',
    });
    expect(read('range=day', '2026-12-08')).toMatchObject({ from: '2026-12-08' });
    expect(read('range=today', '2026-12-08')).toMatchObject({ range: 'day', to: '2026-12-08' });
  });

  it('puts 30 June in the fiscal year that began the July before, and 1 July in a new one', () => {
    expect(read('range=fiscalYear', '2026-06-30')).toMatchObject({ from: '2025-07-01' });
    expect(read('range=fiscalYear', '2026-07-01')).toMatchObject({
      from: '2026-07-01',
      to: '2026-07-01',
    });
    expect(read('range=fiscalYear', '2027-01-15')).toMatchObject({ from: '2026-07-01' });
  });

  it('a past fiscal year runs July to June', () => {
    expect(read('range=fiscalYear&fy=2025', '2026-12-08')).toEqual({
      range: 'fiscalYear',
      fiscalYear: 2025,
      from: '2025-07-01',
      to: '2026-06-30',
    });
  });

  it('all time runs from 2000-01-01 (as on the dashboard) to today', () => {
    expect(read('range=all', '2026-12-08')).toEqual({
      range: 'all',
      from: '2000-01-01',
      to: '2026-12-08',
    });
  });

  it('ignores an unknown range, a malformed month and a malformed date', () => {
    expect(read('range=year', '2026-12-08').range).toBe('month');
    expect(read('month=2026-13', '2026-12-08')).toMatchObject({ month: '2026-12' });
    expect(read('range=custom&from=nope&to=2026-12-01', '2026-12-08')).toEqual({
      range: 'custom',
      from: undefined,
      to: '2026-12-01',
    });
  });

  it('shiftMonth crosses the year both ways', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
  });
});

describe('<CollectionsReport>', () => {
  it('method groupBy labels the API-provided key through useMethodLabel, not a hardcoded name', async () => {
    mockApi({
      [`GET ${B}/reports/collections`]: () =>
        json(200, {
          from: '2026-11-01',
          to: '2026-11-19',
          groupBy: 'method',
          items: [{ key: 'bkash', count: 2, amount: '1000.00' }],
          totalAmount: '1000.00',
          page: 1,
          pageSize: 10,
          total: 1,
        }),
    });
    nav.search = 'groupBy=method';
    renderInBusiness(<CollectionsReport slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    // The raw key never reaches the page; useMethodLabel resolves it (`dealership.sales.collections`).
    expect(await screen.findByText('bKash')).toBeInTheDocument();
    expect(screen.queryByText('bkash')).not.toBeInTheDocument();
  });
});

describe('<CollectionsReport> opening balance row', () => {
  it('puts a dash in the count column: counts are software records only', async () => {
    mockApi({
      [`GET ${B}/reports/collections`]: () =>
        json(
          200,
          collectionsReportResponse({
            totalAmount: '13500.00',
            opening: { amount: '2000.00' },
          }),
        ),
    });
    renderInBusiness(<CollectionsReport slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    const row = await screen.findByRole('row', { name: /Opening Balance/ });
    expect(row).toHaveTextContent('—');
    expect(row).toHaveTextContent('৳2,000');
    expect(screen.getByRole('row', { name: /Total/ })).toHaveTextContent('৳13,500');
  });
});

describe('<DuesReport>', () => {
  it('shows the three aging buckets and the due/advance totals', async () => {
    mockApi({ [`GET ${B}/reports/dues`]: () => json(200, duesReportResponse()) });
    const { container } = renderInBusiness(<DuesReport slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    const row = await screen.findByRole('row', { name: /City Hardware/ });
    expect(row).toHaveTextContent('৳4,000');
    expect(row).toHaveTextContent('৳3,000');
    expect(row).toHaveTextContent('৳2,000');
    const totalRow = screen.getByRole('row', { name: /Total/ });
    expect(totalRow).toHaveTextContent('৳9,000'); // totalDue
    expect(totalRow).toHaveTextContent('৳1,500'); // totalAdvance
    // Due and advance say it all: no separate balance column.
    expect(screen.queryByRole('columnheader', { name: 'Balance' })).not.toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Due' })).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });
});
