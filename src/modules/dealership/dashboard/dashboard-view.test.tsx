import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { businessToday } from '@/core/i18n/format';
import type { Me } from '@/core/auth/types';
import { MANAGER_PERMISSIONS, business, managerMe, ownerMe } from '../../../../test/fixtures/me';
import { json, mockApi, renderInBusiness } from '../../../../test/settings-utils';
import { expectNoA11yViolations } from '../../../../test/utils';
import { fiscalMonthKeys } from '../fiscal-period';
import { BID } from '../reports/fixtures';
import { DashboardView } from './dashboard-view';

// Fixed mid-month so "this month" and "today" are always different windows below
// (both based on the real current date otherwise, flaking on the month's 1st day).
vi.useFakeTimers({ shouldAdvanceTime: true });
vi.setSystemTime(new Date('2026-06-15T06:00:00.000Z'));
afterAll(() => vi.useRealTimers());

const B = '/b/example-cement';
const TODAY = businessToday();
const MONTH_START = `${TODAY.slice(0, 8)}01`;
// The fiscal year runs July to June, so July onwards starts this calendar year, else the last one.
const FY_START = `${Number(TODAY.slice(0, 4)) - (Number(TODAY.slice(5, 7)) >= 7 ? 0 : 1)}-07-01`;
const FISCAL_YEAR = Number(FY_START.slice(0, 4));
/** The fiscal year a series request asked for (`?fiscalYear=`), July to June. */
const askedFiscalYear = (url: string) =>
  Number(new URL(url, 'http://test').searchParams.get('fiscalYear'));

const meWith = (base: Me, permissions: string[]): Me => ({
  ...base,
  businesses: [business({ permissions })],
});

const bucket = {
  opening: '0.00',
  collectionsIn: '0.00',
  in: '0.00',
  out: '0.00',
  closing: '0.00',
};

/** Every endpoint the dashboard calls, with self-consistent figures. */
const kpiWindow = {
  from: MONTH_START,
  to: TODAY,
  collection: '325750.00',
  sales: '485200.00',
  salesQuantity: '1250.000',
  purchaseQuantity: '980.000',
};

const routes = ({
  withProfit = true,
  target = null as number | null,
}: { withProfit?: boolean; target?: number | null } = {}) => ({
  [`GET ${B}/dashboard/kpis`]: () => json(200, { current: kpiWindow }),
  [`GET ${B}/reports/sales`]: () =>
    json(200, {
      totalAmount: '485200.00',
      totalQuantity: '1250',
      items: [],
      page: 1,
      pageSize: 10,
      total: 0,
    }),
  [`GET ${B}/reports/collections`]: () =>
    json(200, { totalAmount: '325750.00', items: [], page: 1, pageSize: 10, total: 0 }),
  [`GET ${B}/purchases/summary`]: () =>
    json(200, {
      from: MONTH_START,
      to: TODAY,
      count: 3,
      totalQuantity: '980',
      totalAmount: '310000.00',
    }),
  [`GET ${B}/dashboard/finance-summary`]: () =>
    json(200, {
      from: MONTH_START,
      to: TODAY,
      sales: '485200.00',
      collection: '325750.00',
      customerDue: '275000.00',
      expenses: '95000.00',
      commissionReceived: '125000.00',
      ...(withProfit
        ? {
            totalPurchase: '310000.00',
            currentStockQuantity: '980.000',
            currentStockValue: '588000.00',
            cogs: '454750.00',
            grossProfit: '30450.00',
            netProfit: '60450.00',
            // netProfit − creditSales − stockBuildUp − manualNet, as the API guarantees.
            cashFlowNet: '45750.00',
            bridge: {
              creditSales: '159450.00',
              stockBuildUp: '-144750.00',
              manualNet: '0.00',
            },
            uncostedQuantityDelivered: '0.000',
            uncostedQuantityOnHand: '0.000',
            uncostedDeliveryLines: 0,
            costComplete: true,
          }
        : {}),
    }),
  [`GET ${B}/dashboard/cashbook`]: () =>
    json(200, {
      from: MONTH_START,
      to: TODAY,
      cash: { ...bucket, closing: '350000.00' },
      bank: bucket,
      unassigned: bucket,
      availableCashAndBank: '350000.00',
    }),
  [`GET ${B}/dashboard/monthly-series`]: ({ url }: { url: string }) =>
    json(200, {
      fiscalYear: askedFiscalYear(url),
      months: fiscalMonthKeys(askedFiscalYear(url)).map((month) => ({
        month,
        collection: '325750.00',
        sales: '485200.00',
        salesQuantity: '1250.000',
        purchaseQuantity: '980.000',
        purchaseAmount: '310000.00',
      })),
    }),
  [`GET ${B}/dashboard/commission-series`]: ({ url }: { url: string }) =>
    json(200, {
      fiscalYear: askedFiscalYear(url),
      months: fiscalMonthKeys(askedFiscalYear(url)).map((month) => ({
        month,
        received: '125000.00',
      })),
      yearReceived: '1250000.00',
      lifetimeReceived: '1250000.00',
    }),
  [`GET ${B}/product-units`]: () =>
    json(200, {
      defaultUnitKey: 'bag',
      items: [{ key: 'bag', nameEn: 'Bag', nameBn: 'বস্তা', decimals: 0 }],
    }),
  [`GET ${B}/change-requests/pending-count`]: () => json(200, { count: 3 }),
  [`GET ${B}/dashboard/settings`]: () => json(200, { monthlyPurchaseTargetBags: target }),
});

const cardFor = (name: string) =>
  screen.getByRole('link', { name: `${name}: open page` }).closest('article') as HTMLElement;

describe('<DashboardView>', () => {
  it('renders every panel of the reference and passes an accessibility check', async () => {
    mockApi(routes());
    const { container } = renderInBusiness(
      <DashboardView slug="example-cement" businessId={BID} />,
      { me: ownerMe },
    );
    expect(await screen.findByRole('heading', { name: 'This Month' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Today', level: 2 })).toBeInTheDocument();
    for (const name of [
      'Sales & Collection Overview',
      'Commission Overview',
      'Key Information',
      'Financial Summary',
      'Monthly / Daily Summary',
      'Cash Flow Snapshot',
    ]) {
      // The chart panels load their code lazily, so wait for them.
      expect(await screen.findByRole('heading', { name })).toBeInTheDocument();
    }
    await expectNoA11yViolations(container);
  });

  it('shows the twelve KPI cards, each linking to its parent page for the chosen period', async () => {
    mockApi(routes());
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    await screen.findByRole('link', { name: 'Total Collection: open page' });

    const monthly: [string, string][] = [
      ['Total Collection', 'collections'],
      ['Total Sales', 'reports/sales'],
      ['Sales Quantity', 'reports/sales'],
      ['Purchase Quantity', 'purchases'],
    ];
    for (const [name, parent] of monthly) {
      expect(screen.getByRole('link', { name: `${name}: open page` })).toHaveAttribute(
        'href',
        `${B}/${parent}?from=${MONTH_START}&to=${TODAY}`,
      );
    }
    const daily: [string, string][] = [
      ["Today's Collection", 'collections'],
      ["Today's Sales", 'reports/sales'],
      ["Today's Sales Qty", 'reports/sales'],
      ["Today's Purchase Qty", 'purchases'],
    ];
    for (const [name, parent] of daily) {
      expect(screen.getByRole('link', { name: `${name}: open page` })).toHaveAttribute(
        'href',
        `${B}/${parent}?from=${TODAY}&to=${TODAY}`,
      );
    }
    // The fiscal-year row is fixed at 1 July to today, so the months the owner typed in Opening
    // Balance are on the dashboard without touching a filter.
    const fiscal: [string, string][] = [
      ['Collection (fiscal year)', 'collections'],
      ['Sales (fiscal year)', 'reports/sales'],
      ['Sales Qty (fiscal year)', 'reports/sales'],
      ['Purchase Qty (fiscal year)', 'purchases'],
    ];
    for (const [name, parent] of fiscal) {
      expect(screen.getByRole('link', { name: `${name}: open page` })).toHaveAttribute(
        'href',
        `${B}/${parent}?from=${FY_START}&to=${TODAY}`,
      );
    }
    // It has no pills of its own: the window is the fiscal year and nothing else.
    expect(within(cardFor('Collection (fiscal year)')).queryByRole('button')).toBeNull();
  });

  it('changes only its own card when a period pill is used, and never navigates', async () => {
    mockApi(routes());
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    const user = userEvent.setup();
    await screen.findByRole('link', { name: 'Total Collection: open page' });

    const collection = cardFor('Total Collection');
    // The pills sit outside the navigation link, so using one is not a click
    // on the card.
    const allTime = within(collection).getByRole('button', { name: 'All Time' });
    expect(collection.querySelector('a')?.contains(allTime)).toBe(false);

    await user.click(allTime);
    expect(collection.querySelector('a')).toHaveAttribute(
      'href',
      `${B}/collections?from=2000-01-01&to=${TODAY}`,
    );
    // Its neighbour is untouched: each card carries its own period.
    expect(cardFor('Total Sales').querySelector('a')).toHaveAttribute(
      'href',
      `${B}/reports/sales?from=${MONTH_START}&to=${TODAY}`,
    );
  });

  it('asks for the KPI figures once per row, not once per card and window', async () => {
    const { calls } = mockApi(routes());
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    await screen.findByRole('link', { name: 'Total Collection: open page' });
    const paths = calls.map((call) => call.path);
    // This Month, Today and the fiscal year: one request each, for that row's window only.
    expect(paths.filter((p) => p === `${B}/dashboard/kpis`)).toHaveLength(3);
    // Nothing is compared with last month or yesterday, so nothing is asked for.
    expect(calls.some((call) => call.url.includes('prevFrom') || call.url.includes('prevTo'))).toBe(
      false,
    );
    expect(paths).not.toContain(`${B}/reports/sales`);
    expect(paths).not.toContain(`${B}/reports/collections`);
    expect(paths).not.toContain(`${B}/purchases/summary`);
  });

  it('shows no comparison line on any KPI card', async () => {
    mockApi(routes());
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    await screen.findByRole('link', { name: 'Total Collection: open page' });
    for (const name of ['Total Collection', 'Total Sales', "Today's Sales"]) {
      const card = cardFor(name);
      expect(within(card).queryByText(/vs Last Month|vs Yesterday/)).toBeNull();
      expect(card.textContent).not.toMatch(/[▲▼]/);
    }
  });

  it('hides the bags-bought cards when the answer has no purchase quantity', async () => {
    mockApi({
      ...routes(),
      [`GET ${B}/dashboard/kpis`]: () => {
        const { purchaseQuantity: _omitted, ...withoutPurchase } = kpiWindow;
        return json(200, { current: withoutPurchase });
      },
    });
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    await screen.findByRole('link', { name: 'Total Collection: open page' });
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'Purchase Quantity: open page' })).toBeNull(),
    );
    expect(screen.getByRole('link', { name: 'Total Sales: open page' })).toBeInTheDocument();
  });

  it('has no welcome text, only a screen-reader page title', async () => {
    mockApi(routes());
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    await screen.findByRole('link', { name: 'Total Collection: open page' });
    expect(screen.queryByText(/welcome/i)).toBeNull();
    expect(screen.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeInTheDocument();
  });

  it('lists collection, sales and purchase in the overview chart legend', async () => {
    mockApi(routes());
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    const heading = await screen.findByRole('heading', { name: 'Sales & Collection Overview' });
    const panel = heading.closest('section') as HTMLElement;
    const legend = within(panel).getByRole('list');
    expect(within(legend).getAllByRole('listitem')).toHaveLength(3);
  });

  it('asks for this fiscal year and the one before, and labels the yearly figures by fiscal year', async () => {
    const { calls } = mockApi(routes());
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    const user = userEvent.setup();
    const keyInfo = (await screen.findByRole('heading', { name: 'Key Information' })).closest(
      'section',
    ) as HTMLElement;
    expect(await within(keyInfo).findByText('(This FY)')).toBeInTheDocument();
    await screen.findByRole('heading', { name: 'Commission Overview' });
    await waitFor(() => {
      const series = calls.filter((c) => c.path.endsWith('-series')).map((c) => c.url);
      for (const path of ['monthly-series', 'commission-series']) {
        for (const fy of [FISCAL_YEAR, FISCAL_YEAR - 1]) {
          expect(series).toContain(`/api/v1${B}/dashboard/${path}?fiscalYear=${fy}`);
        }
      }
      // Never the calendar year: a fiscal year is July to June.
      expect(series.some((url) => url.includes('year=') && !url.includes('fiscalYear='))).toBe(
        false,
      );
    });
    const chart = (
      await screen.findByRole('heading', { name: 'Sales & Collection Overview' })
    ).closest('section') as HTMLElement;
    await user.click(within(chart).getByRole('combobox'));
    expect(await screen.findByRole('option', { name: 'This FY (Jul – Jun)' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /this year/i })).toBeNull();
  });

  it('filters the panels with the same pastel dropdowns as the KPI cards', async () => {
    mockApi(routes());
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    const user = userEvent.setup();
    const heading = await screen.findByRole('heading', { name: 'Financial Summary' });
    const panel = heading.closest('section') as HTMLElement;
    await user.click(
      within(panel).getByRole('combobox', { name: 'Choose month for Financial Summary' }),
    );
    await user.click(await screen.findByRole('option', { name: 'Feb' }));
    expect(within(panel).getByRole('button', { name: 'All Time' })).toBeInTheDocument();
    expect(
      within(panel).getByRole('combobox', { name: 'Choose month for Financial Summary' }),
    ).toHaveTextContent('Feb');
    const daily = (await screen.findByRole('heading', { name: 'Monthly / Daily Summary' })).closest(
      'section',
    ) as HTMLElement;
    await user.click(within(daily).getByRole('combobox'));
    await user.click(await screen.findByRole('option', { name: 'Today' }));
    expect(within(daily).getByRole('combobox')).toHaveTextContent('Today');
    expect(
      within(
        screen
          .getByRole('heading', { name: 'Sales & Collection Overview' })
          .closest('section') as HTMLElement,
      ).getByRole('combobox'),
    ).toBeInTheDocument();
  });

  it('picks a month and year from the dropdowns and keeps All Time at the bottom', async () => {
    mockApi(routes());
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    const user = userEvent.setup();
    await screen.findByRole('link', { name: 'Total Collection: open page' });

    const collection = cardFor('Total Collection');
    expect(within(collection).queryByRole('button', { name: 'Last Month' })).toBeNull();
    const month = within(collection).getByLabelText('Choose month for Total Collection');
    const year = within(collection).getByLabelText('Choose year for Total Collection');
    expect(collection.querySelector('a')?.contains(month)).toBe(false);
    // Month, year and All Time sit together in the card's bottom row, not in its header.
    const allTimeButton = within(collection).getByRole('button', { name: 'All Time' });
    const row = month.closest('div') as HTMLElement;
    expect(row.contains(year)).toBe(true);
    expect(row.contains(allTimeButton)).toBe(true);

    await user.click(year);
    await user.click(await screen.findByRole('option', { name: '25' }));
    await user.click(month);
    await user.click(await screen.findByRole('option', { name: 'Feb' }));
    expect(collection.querySelector('a')).toHaveAttribute(
      'href',
      `${B}/collections?from=2025-02-01&to=2025-02-28`,
    );
    expect(cardFor('Total Sales').querySelector('a')).toHaveAttribute(
      'href',
      `${B}/reports/sales?from=${MONTH_START}&to=${TODAY}`,
    );
  });

  it('shows the net profit the backend computed, with its change', async () => {
    mockApi(routes());
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    const heading = await screen.findByRole('heading', { name: 'Financial Summary' });
    const panel = heading.closest('section') as HTMLElement;

    expect(await within(panel).findByText('Net profit (accrual)')).toBeInTheDocument();
    expect(within(panel).getByText('৳ 60,450')).toBeInTheDocument();
    // The working is on the card, so the figure is never a number with no explanation.
    expect(
      within(panel).getByText('Sales − cost of goods sold − expenses + commission'),
    ).toBeInTheDocument();
    // The four rows that make up the profit, and the two that do not.
    for (const row of ['Total Sales', 'Purchase Cost of Sales', 'Expenses', 'Commission']) {
      expect(within(panel).getByText(row)).toBeInTheDocument();
    }
    expect(within(panel).getByText('Collection')).toBeInTheDocument();
    expect(within(panel).getByText('Due')).toBeInTheDocument();
    // No placeholder text anywhere: the figure is real.
    expect(within(panel).queryByText(/Awaiting/i)).toBeNull();
  });

  it('shows net cash flow beside the profit, named so it cannot be read as profit', async () => {
    mockApi(routes());
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    const heading = await screen.findByRole('heading', { name: 'Financial Summary' });
    const panel = heading.closest('section') as HTMLElement;
    // The Accounts page's own figure, right under the profit: the two are meant to differ, and
    // the owner reading one as a contradiction of the other is what started all this.
    expect(await within(panel).findByText('Net cash flow')).toBeInTheDocument();
    expect(
      within(panel).getByText(
        'Money in − money out. The figure on the Accounts page; this is not profit.',
      ),
    ).toBeInTheDocument();
  });

  it('hides cost and profit from a manager, who has no profit.view', async () => {
    mockApi(routes({ withProfit: false }));
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, {
      me: meWith(managerMe, MANAGER_PERMISSIONS),
    });
    const heading = await screen.findByRole('heading', { name: 'Financial Summary' });
    const panel = heading.closest('section') as HTMLElement;
    await within(panel).findByText('Total Sales');
    expect(within(panel).queryByText('Net profit (accrual)')).toBeNull();
    expect(within(panel).queryByText('Purchase Cost of Sales')).toBeNull();
    // The rest of the summary is still there.
    expect(await within(panel).findByText('Total Sales')).toBeInTheDocument();
  });

  it('keeps the Commission Overview out of a manager’s dashboard (owner-only)', async () => {
    mockApi({
      ...routes({ withProfit: false }),
      [`GET ${B}/dashboard/commission-series`]: () =>
        json(403, { statusCode: 403, code: 'ACCESS_DENIED' }),
    });
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, {
      me: meWith(managerMe, MANAGER_PERMISSIONS),
    });
    await screen.findByRole('heading', { name: 'Financial Summary' });
    expect(screen.queryByRole('heading', { name: 'Commission Overview' })).toBeNull();
    // Key Information drops its two commission rows but keeps the due.
    const keyInfo = screen
      .getByRole('heading', { name: 'Key Information' })
      .closest('section') as HTMLElement;
    expect(within(keyInfo).queryByText('Total Commission')).toBeNull();
    expect(within(keyInfo).getByText('Total Due')).toBeInTheDocument();
  });

  // Reverses the 2026-11-27 decision to hide this (DECISIONS.md): with the FIFO backfill still
  // uncommitted, the profit is overstated by an unknown amount, and a figure shown without
  // saying so reads as verified when it is not.
  it('warns on the Financial Summary when some delivered bags have no known cost', async () => {
    mockApi({
      ...routes(),
      [`GET ${B}/dashboard/finance-summary`]: () =>
        json(200, {
          from: MONTH_START,
          to: TODAY,
          sales: '485200.00',
          collection: '0.00',
          customerDue: '485200.00',
          expenses: '0.00',
          commissionReceived: '0.00',
          totalPurchase: '310000.00',
          currentStockQuantity: '980.000',
          currentStockValue: '588000.00',
          cogs: '0.00',
          netProfit: '485200.00',
          uncostedQuantityDelivered: '12.000',
          uncostedQuantityOnHand: '12.000',
          uncostedDeliveryLines: 11,
          costComplete: false,
        }),
    });
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    const heading = await screen.findByRole('heading', { name: 'Financial Summary' });
    const panel = heading.closest('section') as HTMLElement;
    expect(await within(panel).findByText('Net profit (accrual)')).toBeInTheDocument();
    expect(within(panel).getByTestId('finance-cost-incomplete')).toHaveTextContent(
      /no known purchase price/i,
    );
  });

  it('shows no such warning when every delivered bag had a known cost', async () => {
    mockApi(routes());
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    const heading = await screen.findByRole('heading', { name: 'Financial Summary' });
    const panel = heading.closest('section') as HTMLElement;
    await within(panel).findByText('Net profit (accrual)');
    expect(within(panel).queryByTestId('finance-cost-incomplete')).toBeNull();
  });

  it('hides the commission row in Financial Summary from a user without commission.view', async () => {
    mockApi({
      ...routes({ withProfit: false }),
      // What the hardened backend sends a manager: commissionReceived is simply absent, not zero.
      [`GET ${B}/dashboard/finance-summary`]: () =>
        json(200, {
          from: MONTH_START,
          to: TODAY,
          sales: '485200.00',
          collection: '325750.00',
          customerDue: '275000.00',
          expenses: '95000.00',
        }),
    });
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, {
      me: meWith(managerMe, MANAGER_PERMISSIONS),
    });
    const heading = await screen.findByRole('heading', { name: 'Financial Summary' });
    const panel = heading.closest('section') as HTMLElement;
    await within(panel).findByText('Total Sales');
    // The commission row and its label never appear; collection/due still do.
    expect(within(panel).queryByText('Commission')).toBeNull();
    expect(within(panel).getByText('Collection')).toBeInTheDocument();
  });

  it('shows the Today KPI row without any period pills (one window only)', async () => {
    mockApi(routes());
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    await screen.findByRole('link', { name: "Today's Collection: open page" });
    // The fiscal-year row set the pattern: one window per row. Today follows it.
    for (const name of [
      "Today's Collection",
      "Today's Sales",
      "Today's Sales Qty",
      "Today's Purchase Qty",
    ]) {
      expect(within(cardFor(name)).queryByRole('button')).toBeNull();
    }
    // The month row keeps its pills — only Today lost them.
    expect(
      within(cardFor('Total Collection')).getByRole('button', { name: 'All Time' }),
    ).toBeInTheDocument();
  });

  it('places the fiscal-year and this-month period tags next to the Key Information labels', async () => {
    mockApi(routes());
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    const keyInfo = (await screen.findByRole('heading', { name: 'Key Information' })).closest(
      'section',
    ) as HTMLElement;
    const fyTag = await within(keyInfo).findByText('(This FY)');
    const monthTag = await within(keyInfo).findByText('(This Month)');
    // Each tag sits in the same paragraph as its label, so they read as one line.
    expect(fyTag.closest('p')?.textContent).toContain('Total Commission');
    expect(monthTag.closest('p')?.textContent).toContain('Monthly Commission');
  });

  it('shows the owner a purchase-target card with an edit button and no target yet', async () => {
    mockApi(routes({ target: null }));
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    const cashFlow = (await screen.findByRole('heading', { name: 'Cash Flow Snapshot' })).closest(
      'section',
    ) as HTMLElement;
    expect(await within(cashFlow).findByText('Monthly Purchase Target')).toBeInTheDocument();
    expect(await within(cashFlow).findByText('No target set yet')).toBeInTheDocument();
    // The owner has dashboard.settings.manage, so the "Set target" control is there.
    expect(await within(cashFlow).findByRole('button', { name: /Set target/ })).toBeInTheDocument();
  });

  it('shows a manager the purchase target read-only, with no edit button', async () => {
    mockApi(routes({ withProfit: false, target: 40_000 }));
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, {
      me: meWith(managerMe, MANAGER_PERMISSIONS),
    });
    const cashFlow = (await screen.findByRole('heading', { name: 'Cash Flow Snapshot' })).closest(
      'section',
    ) as HTMLElement;
    await within(cashFlow).findByText('Monthly Purchase Target');
    // Manager sees the progress but no pencil edit control (owner-only).
    expect(within(cashFlow).queryByRole('button', { name: 'Edit' })).toBeNull();
    expect(within(cashFlow).queryByRole('button', { name: /Set target/ })).toBeNull();
    // The target figure is still visible, read-only.
    expect(within(cashFlow).getByText(/40,000/)).toBeInTheDocument();
  });

  it('shows "Sponsored by CodTox Ltd." at the bottom of the Cash Flow Snapshot', async () => {
    mockApi(routes());
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    const cashFlow = (await screen.findByRole('heading', { name: 'Cash Flow Snapshot' })).closest(
      'section',
    ) as HTMLElement;
    expect(within(cashFlow).getByText(/Sponsored by CodTox Ltd\./)).toBeInTheDocument();
    // The old loose "cash in hand" / "profit" notes no longer sit under the two figures.
    expect(within(cashFlow).queryByText(/profit, not cash/i)).toBeNull();
  });

  it('owner edits the target and PUTs the value to /dashboard/settings', async () => {
    const { calls } = mockApi({
      ...routes({ target: null }),
      [`PUT ${B}/dashboard/settings`]: () => json(200, { monthlyPurchaseTargetBags: 40_000 }),
    });
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    const user = userEvent.setup();
    const cashFlow = (await screen.findByRole('heading', { name: 'Cash Flow Snapshot' })).closest(
      'section',
    ) as HTMLElement;
    await user.click(await within(cashFlow).findByRole('button', { name: /Set target/ }));
    const input = await within(cashFlow).findByPlaceholderText('e.g. 40,000');
    await user.type(input, '40000');
    await user.click(within(cashFlow).getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      const put = calls.find((c) => c.method === 'PUT' && c.path === `${B}/dashboard/settings`);
      expect(put?.body).toEqual({ monthlyPurchaseTargetBags: 40_000 });
    });
  });
});
