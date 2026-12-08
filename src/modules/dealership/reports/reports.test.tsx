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
import { readReportRange } from './report-range';
import { currentFiscalYearRange } from '../fiscal-period';
import { B, BID, duesReportResponse, salesReportResponse } from './fixtures';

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
    expect(screen.getByText('৳1,20,000.00')).toBeInTheDocument(); // totalAmount footer
    expect(screen.getByRole('link', { name: 'Page 2' })).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('switching groupBy writes to the URL and resets the page', async () => {
    nav.search = 'page=2';
    mockApi({ [`GET ${B}/reports/sales`]: () => json(200, salesReportResponse()) });
    renderInBusiness(<SalesReport slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    await screen.findByText('৳1,20,000.00');
    await userEvent.selectOptions(screen.getByLabelText('Group by'), 'customer');
    expect(nav.replace).toHaveBeenLastCalledWith(
      '/b/example-cement/reports/sales?groupBy=customer',
      { scroll: false },
    );
  });
});

describe('report period toggle', () => {
  const today = businessToday();
  const monthStart = `${today.slice(0, 7)}-01`;
  const salesCalls = (calls: { path: string; url: string }[]) =>
    calls.filter((c) => c.path === `${B}/reports/sales`).map((c) => c.url);
  const renderSales = () =>
    renderInBusiness(<SalesReport slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });

  it('opens on this month, asks the API for 1st → today and shows those dates', async () => {
    const api = mockApi({ [`GET ${B}/reports/sales`]: () => json(200, salesReportResponse()) });
    const { container } = renderSales();
    await screen.findByText('৳1,20,000.00');
    expect(screen.getByRole('button', { name: 'This month' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    for (const name of ['Today', 'This FY', 'Custom dates']) {
      expect(screen.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'false');
    }
    expect(screen.queryByLabelText('From')).not.toBeInTheDocument();
    expect(salesCalls(api.calls)[0]).toContain(`from=${monthStart}&to=${today}`);
    await expectNoA11yViolations(container);
  });

  it('a preset goes to the URL as ?range= and back to page 1; "This month" clears it', async () => {
    nav.search = 'page=3';
    mockApi({ [`GET ${B}/reports/sales`]: () => json(200, salesReportResponse()) });
    renderSales();
    await screen.findByText('৳1,20,000.00');
    await userEvent.click(screen.getByRole('button', { name: 'This FY' }));
    expect(nav.replace).toHaveBeenLastCalledWith(
      '/b/example-cement/reports/sales?range=fiscalYear',
      { scroll: false },
    );
    await userEvent.click(screen.getByRole('button', { name: 'Today' }));
    expect(nav.replace).toHaveBeenLastCalledWith('/b/example-cement/reports/sales?range=today', {
      scroll: false,
    });
    await userEvent.click(screen.getByRole('button', { name: 'This month' }));
    expect(nav.replace).toHaveBeenLastCalledWith('/b/example-cement/reports/sales', {
      scroll: false,
    });
  });

  it('?range=fiscalYear asks for 1 July of this fiscal year to today', async () => {
    nav.search = 'range=fiscalYear';
    const api = mockApi({ [`GET ${B}/reports/sales`]: () => json(200, salesReportResponse()) });
    renderSales();
    await screen.findByText('৳1,20,000.00');
    const fy = currentFiscalYearRange(today);
    expect(fy.from.slice(5)).toBe('07-01');
    expect(salesCalls(api.calls)[0]).toContain(`from=${fy.from}&to=${today}`);
    expect(screen.getByRole('button', { name: 'This FY' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('?range=today asks for today only', async () => {
    nav.search = 'range=today';
    const api = mockApi({ [`GET ${B}/reports/sales`]: () => json(200, salesReportResponse()) });
    renderSales();
    await screen.findByText('৳1,20,000.00');
    expect(salesCalls(api.calls)[0]).toContain(`from=${today}&to=${today}`);
  });

  it('"Custom dates" starts from the window on screen and shows the date boxes', async () => {
    mockApi({ [`GET ${B}/reports/sales`]: () => json(200, salesReportResponse()) });
    renderSales();
    await screen.findByText('৳1,20,000.00');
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
    await screen.findByText('৳1,20,000.00');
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
    await screen.findByText('৳1,20,000.00');
    expect(screen.getByRole('button', { name: 'Custom dates' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(salesCalls(api.calls)[0]).toContain('from=2026-07-01&to=2026-11-30');
  });
});

describe('readReportRange', () => {
  const read = (search: string, today: string) =>
    readReportRange(new URLSearchParams(search), today);

  it('defaults to this month', () => {
    expect(read('', '2026-12-08')).toEqual({
      range: 'month',
      from: '2026-12-01',
      to: '2026-12-08',
    });
  });

  it('puts 30 June in the fiscal year that began the July before, and 1 July in a new one', () => {
    expect(read('range=fiscalYear', '2026-06-30')).toMatchObject({ from: '2025-07-01' });
    expect(read('range=fiscalYear', '2026-07-01')).toMatchObject({
      from: '2026-07-01',
      to: '2026-07-01',
    });
    expect(read('range=fiscalYear', '2027-01-15')).toMatchObject({ from: '2026-07-01' });
  });

  it('ignores an unknown range and a malformed date', () => {
    expect(read('range=year', '2026-12-08').range).toBe('month');
    expect(read('range=custom&from=nope&to=2026-12-01', '2026-12-08')).toEqual({
      range: 'custom',
      from: undefined,
      to: '2026-12-01',
    });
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

describe('<DuesReport>', () => {
  it('shows the three aging buckets and the due/advance totals', async () => {
    mockApi({ [`GET ${B}/reports/dues`]: () => json(200, duesReportResponse()) });
    const { container } = renderInBusiness(<DuesReport slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    const row = await screen.findByRole('row', { name: /City Hardware/ });
    expect(row).toHaveTextContent('৳4,000.00');
    expect(row).toHaveTextContent('৳3,000.00');
    expect(row).toHaveTextContent('৳2,000.00');
    const totalRow = screen.getByRole('row', { name: /Total/ });
    expect(totalRow).toHaveTextContent('৳9,000.00'); // totalDue
    expect(totalRow).toHaveTextContent('৳1,500.00'); // totalAdvance
    await expectNoA11yViolations(container);
  });
});
