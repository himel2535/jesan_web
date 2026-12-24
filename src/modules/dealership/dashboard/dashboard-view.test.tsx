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
  creditLimit = '400000.00' as string | null,
  supplierLimit = '1500000.00' as string | null,
}: {
  withProfit?: boolean;
  target?: number | null;
  creditLimit?: string | null;
  supplierLimit?: string | null;
} = {}) => ({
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
      // Absent (not zero) for a user without customer.due.view.
      ...(creditLimit === null ? {} : { customerCreditLimit: creditLimit }),
      ...(supplierLimit === null ? {} : { supplierCreditLimit: supplierLimit }),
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
            // netProfit − creditSales − stockBuildUp − manualNet + financingNet, as the API guarantees.
            creditTotalNet: '45750.00',
            bridge: {
              creditSales: '159450.00',
              stockBuildUp: '-144750.00',
              manualNet: '0.00',
              financingNet: '0.00',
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

/**
 * `GET dashboard/overview` built from the separate routes, so a part is by construction the body of
 * its own endpoint for the window named in the query (as the API guarantees).
 */
const withOverview = (base: ReturnType<typeof routes>) => {
  const part = async (route: string, url: string) =>
    (
      await (
        base[`GET ${B}/dashboard/${route}` as keyof typeof base] as (a: { url: string }) => Response
      )({ url })
    ).json();
  return {
    ...base,
    [`GET ${B}/dashboard/overview`]: async ({ url }: { url: string }) => {
      const q = new URL(url, 'http://test').searchParams;
      const range = (from: string, to: string) => `?from=${q.get(from)}&to=${q.get(to)}`;
      const year = (n: number) => `?fiscalYear=${String(Number(q.get('fiscalYear')) - n)}`;
      const wanted = q.get('part');
      const core = wanted !== 'finance';
      const heavy = wanted !== 'core';
      const full = {
        kpis: {
          day: await part('kpis', range('dayFrom', 'dayTo')),
          month: await part('kpis', range('monthFrom', 'monthTo')),
          fiscal: await part('kpis', range('fiscalFrom', 'fiscalTo')),
        },
        finance: {
          day: await part('finance-summary', range('dayFrom', 'dayTo')),
          month: await part('finance-summary', range('monthFrom', 'monthTo')),
          previous: await part('finance-summary', range('prevFrom', 'prevTo')),
          fiscal: await part('finance-summary', range('fiscalFrom', 'fiscalTo')),
        },
        monthlySeries: {
          thisFiscalYear: await part('monthly-series', year(0)),
          lastFiscalYear: await part('monthly-series', year(1)),
        },
        settings: await part('settings', ''),
        commissionSeries: {
          thisFiscalYear: await part('commission-series', year(0)),
          lastFiscalYear: await part('commission-series', year(1)),
        },
        cashbook: await part('cashbook', range('monthFrom', 'monthTo')),
      };
      const { finance, ...rest } = full;
      return json(200, { ...(core ? rest : {}), ...(heavy ? { finance } : {}) });
    },
  };
};

describe('<DashboardView> overview', () => {
  it('asks for the first paint in two halves and then for no figure on its own', async () => {
    const { calls } = mockApi(withOverview(routes()));
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    // The figures are on screen, taken from that one answer.
    expect(await within(cardFor('Total Collection')).findByText('৳ 3,25,750')).toBeInTheDocument();
    expect(await screen.findByText('৳ 3,50,000')).toBeInTheDocument();
    // Give any stray request the time to show itself.
    await new Promise((resolve) => setTimeout(resolve, 50));
    const paths = calls.map((call) => call.path);
    // Two halves, started together: the cheap one and the heavy one.
    expect(paths.filter((p) => p === `${B}/dashboard/overview`)).toHaveLength(2);
    for (const separate of [
      'kpis',
      'finance-summary',
      'monthly-series',
      'commission-series',
      'cashbook',
      'settings',
    ]) {
      expect(paths).not.toContain(`${B}/dashboard/${separate}`);
    }
  });

  it('shows the cheap figures while the heavy finance half is still on its way', async () => {
    const base = withOverview(routes());
    const finance = base[`GET ${B}/dashboard/overview`] as (a: {
      url: string;
    }) => Promise<Response>;
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => (release = resolve));
    mockApi({
      ...base,
      [`GET ${B}/dashboard/overview`]: async ({ url }: { url: string }) => {
        if (new URL(url, 'http://test').searchParams.get('part') === 'finance') await held;
        return finance({ url });
      },
    });
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    expect(await within(cardFor('Total Collection')).findByText('৳ 3,25,750')).toBeInTheDocument();
    expect(screen.queryAllByText('৳ 2,75,000')).toHaveLength(0);
    release();
    expect((await screen.findAllByText('৳ 2,75,000')).length).toBeGreaterThan(0);
  });

  it('falls back to the separate requests when the overview fails', async () => {
    const { calls } = mockApi({
      ...routes(),
      [`GET ${B}/dashboard/overview`]: () => json(500, { code: 'INTERNAL_ERROR' }),
    });
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    expect(await within(cardFor('Total Collection')).findByText('৳ 3,25,750')).toBeInTheDocument();
    const paths = calls.map((call) => call.path);
    // One try, not retried, and the cards still got their figures themselves.
    // Two halves, started together: the cheap one and the heavy one.
    expect(paths.filter((p) => p === `${B}/dashboard/overview`)).toHaveLength(2);
    expect(paths).toContain(`${B}/dashboard/kpis`);
  });
});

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
      'Credit Total',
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
    // Today and fiscal KPI cards share short labels; check by href pattern.
    const allLinks = screen.getAllByRole('link', { name: /: open page$/ });
    const dailyLinks = allLinks.filter((a) =>
      a.getAttribute('href')?.includes(`from=${TODAY}&to=${TODAY}`),
    );
    expect(dailyLinks).toHaveLength(4);
    for (const parent of ['collections', 'reports/sales', 'purchases']) {
      expect(dailyLinks.find((a) => a.getAttribute('href')?.includes(parent))).toBeTruthy();
    }
    const fiscalLinks = allLinks.filter((a) =>
      a.getAttribute('href')?.includes(`from=${FY_START}&to=${TODAY}`),
    );
    expect(fiscalLinks).toHaveLength(4);
    for (const parent of ['collections', 'reports/sales', 'purchases']) {
      expect(fiscalLinks.find((a) => a.getAttribute('href')?.includes(parent))).toBeTruthy();
    }
    // No pills on any KPI card now.
    const fiscalSection = screen
      .getByRole('heading', { name: /This Fiscal Year/ })
      .closest('section') as HTMLElement;
    expect(within(fiscalSection).queryByRole('button')).toBeNull();
  });

  it('monthly KPI cards have no period pills or dropdowns', async () => {
    mockApi(routes());
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    await screen.findByRole('link', { name: 'Total Collection: open page' });
    const collection = cardFor('Total Collection');
    expect(within(collection).queryByRole('button', { name: 'All Time' })).toBeNull();
    expect(within(collection).queryByRole('combobox')).toBeNull();
  });

  it('asks for the KPI figures once per row, not once per card and window', async () => {
    const { calls } = mockApi(routes());
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    await screen.findByRole('link', { name: 'Total Collection: open page' });
    // The overview is refused here (404), so the cards ask one by one, as before it existed.
    await waitFor(() =>
      expect(calls.filter((call) => call.path === `${B}/dashboard/kpis`)).toHaveLength(3),
    );
    const paths = calls.map((call) => call.path);
    // This Month, Today and the fiscal year: one request each, for that row's window only.
    expect(paths.filter((p) => p === `${B}/dashboard/kpis`)).toHaveLength(3);
    // Nothing is compared with last month or yesterday, so no KPI request names a window to compare.
    expect(
      calls
        .filter((call) => call.path === `${B}/dashboard/kpis`)
        .some((call) => call.url.includes('prevFrom') || call.url.includes('prevTo')),
    ).toBe(false);
    expect(paths).not.toContain(`${B}/reports/sales`);
    expect(paths).not.toContain(`${B}/reports/collections`);
    expect(paths).not.toContain(`${B}/purchases/summary`);
  });

  it('shows no comparison line on any KPI card', async () => {
    mockApi(routes());
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    await screen.findByRole('link', { name: 'Total Collection: open page' });
    for (const name of ['Total Collection', 'Total Sales']) {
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

  it('monthly KPI cards link to the current month window (no user-selectable pills)', async () => {
    mockApi(routes());
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    await screen.findByRole('link', { name: 'Total Collection: open page' });
    const collection = cardFor('Total Collection');
    expect(collection.querySelector('a')).toHaveAttribute(
      'href',
      `${B}/collections?from=${MONTH_START}&to=${TODAY}`,
    );
  });

  it('shows the net profit the backend computed, with its change', async () => {
    mockApi(routes());
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    const heading = await screen.findByRole('heading', { name: 'Financial Summary' });
    const panel = heading.closest('section') as HTMLElement;

    expect(await within(panel).findByText('Net profit')).toBeInTheDocument();
    expect(within(panel).getByText('৳ 60,450')).toBeInTheDocument();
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
    // Beside the profit, in its own pastel tone so it is never read as a contradiction of it.
    expect(await within(panel).findByText('Net cash flow')).toBeInTheDocument();
    // The explanatory notes under both cards were removed to save space; neither text remains.
    expect(
      within(panel).queryByText('Sales − cost of goods sold − expenses + commission'),
    ).toBeNull();
    expect(
      within(panel).queryByText(
        'Money in − money out. The figure on the Accounts page; this is not profit.',
      ),
    ).toBeNull();
  });

  it('hides cost and profit from a manager, who has no profit.view', async () => {
    mockApi(routes({ withProfit: false }));
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, {
      me: meWith(managerMe, MANAGER_PERMISSIONS),
    });
    const heading = await screen.findByRole('heading', { name: 'Financial Summary' });
    const panel = heading.closest('section') as HTMLElement;
    await within(panel).findByText('Total Sales');
    expect(within(panel).queryByText('Net profit')).toBeNull();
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
    const keyInfo = screen
      .getByRole('heading', { name: 'Key Information' })
      .closest('section') as HTMLElement;
    expect(within(keyInfo).queryByText('Monthly Commission')).toBeNull();
    expect(within(keyInfo).getByText('Total Due')).toBeInTheDocument();
  });

  describe('Key Information and Credit Total', () => {
    const panels = async (creditLimit: string | null, me = ownerMe, extra: object = {}) => {
      mockApi(routes({ creditLimit, ...extra }));
      renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me });
      const panel = async (name: string) =>
        (await screen.findByRole('heading', { name })).closest('section') as HTMLElement;
      return { keyInfo: await panel('Key Information'), credit: await panel('Credit Total') };
    };
    /** The amount standing under a label. */
    const under = (panel: HTMLElement, label: string) =>
      within(panel).getByText(label).closest('li');
    const without = (...gone: string[]) =>
      meWith(
        ownerMe,
        ownerMe.businesses[0]!.permissions.filter((key) => !gone.includes(key)),
      );

    it('no longer shows Monthly Commission, even to the owner', async () => {
      const { keyInfo } = await panels('400000.00');
      await within(keyInfo).findByText('Total Due');
      expect(within(keyInfo).queryByText('Monthly Commission')).toBeNull();
    });

    it('has Cash in Hand in Key Information, and nowhere else', async () => {
      const { keyInfo } = await panels('400000.00');
      await within(keyInfo).findByText('৳ 3,50,000');
      expect(under(keyInfo, 'Cash in Hand')).toHaveTextContent('৳ 3,50,000');
      expect(screen.getAllByText('Cash in Hand')).toHaveLength(1);
    });

    it('shows what customers and suppliers are allowed on two lines, never added up', async () => {
      const { keyInfo, credit } = await panels('400000.00');
      await within(credit).findByText('৳ 4,00,000');
      expect(under(credit, 'Customer Credit')).toHaveTextContent('৳ 4,00,000');
      expect(under(credit, 'Supplier Credit')).toHaveTextContent('৳ 15,00,000');
      expect(within(credit).queryByText('৳ 19,00,000')).toBeNull();
      expect(within(keyInfo).queryByText('৳ 4,00,000')).toBeNull();
      expect(within(keyInfo).queryByRole('img', { name: /above/ })).toBeNull();
    });

    it('shows a red signal on Total Due when the due is above the customers’ credit', async () => {
      const { keyInfo } = await panels('250000.00');
      expect(
        await within(keyInfo).findByRole('img', { name: 'Total Due is above Customer Credit' }),
      ).toBeInTheDocument();
    });

    it('shows no signal when due equals the customers’ credit', async () => {
      const { keyInfo, credit } = await panels('275000.00');
      await within(credit).findByText('৳ 2,75,000');
      expect(within(keyInfo).queryByRole('img', { name: /above/ })).toBeNull();
    });

    it('holds the lines as a dash until the figures arrive, or if the API is older', async () => {
      const { credit } = await panels(null, ownerMe, { supplierLimit: null });
      expect(under(credit, 'Customer Credit')).toHaveTextContent('—');
      expect(under(credit, 'Supplier Credit')).toHaveTextContent('—');
    });

    it('leaves out each line without its own permission, and the signal with the first', async () => {
      const { keyInfo, credit } = await panels(null, without('customer.due.view'));
      await within(keyInfo).findByText('Total Due');
      expect(within(credit).queryByText('Customer Credit')).toBeNull();
      expect(await within(credit).findByText('Supplier Credit')).toBeInTheDocument();
      expect(within(keyInfo).queryByRole('img', { name: /above/ })).toBeNull();
    });

    it('leaves out Supplier Credit without supplier.due.view', async () => {
      const { credit } = await panels('400000.00', without('supplier.due.view'));
      expect(await within(credit).findByText('Customer Credit')).toBeInTheDocument();
      expect(within(credit).queryByText('Supplier Credit')).toBeNull();
    });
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
    expect(await within(panel).findByText('Net profit')).toBeInTheDocument();
    expect(within(panel).getByTestId('finance-cost-incomplete')).toHaveTextContent(
      /no known purchase price/i,
    );
  });

  it('shows no such warning when every delivered bag had a known cost', async () => {
    mockApi(routes());
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    const heading = await screen.findByRole('heading', { name: 'Financial Summary' });
    const panel = heading.closest('section') as HTMLElement;
    await within(panel).findByText('Net profit');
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

  it('shows no period pills on any KPI card row', async () => {
    mockApi(routes());
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    await screen.findByRole('link', { name: 'Total Collection: open page' });
    // No pills on the monthly row either (pills were removed from all rows).
    expect(within(cardFor('Total Collection')).queryByRole('button')).toBeNull();
    expect(within(cardFor('Total Collection')).queryByRole('combobox')).toBeNull();
  });

  it('places the fiscal-year and this-month period tags next to the Key Information labels', async () => {
    mockApi(routes());
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    const keyInfo = (await screen.findByRole('heading', { name: 'Key Information' })).closest(
      'section',
    ) as HTMLElement;
    const fyTag = await within(keyInfo).findByText('(This FY)');
    const monthTags = await within(keyInfo).findAllByText('(This Month)');
    expect(fyTag.closest('p')?.textContent).toContain('Total Cost');
    expect(monthTags.some((el) => el.closest('p')?.textContent?.includes('Monthly Cost'))).toBe(
      true,
    );
  });

  it('shows the owner a purchase-target card with an edit button and no target yet', async () => {
    mockApi(routes({ target: null }));
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    const creditTotal = (await screen.findByRole('heading', { name: 'Credit Total' })).closest(
      'section',
    ) as HTMLElement;
    expect(await within(creditTotal).findByText('Monthly Purchase Target')).toBeInTheDocument();
    expect(await within(creditTotal).findByText('No target set yet')).toBeInTheDocument();
    // The owner has dashboard.settings.manage, so the "Set target" control is there.
    expect(
      await within(creditTotal).findByRole('button', { name: /Set target/ }),
    ).toBeInTheDocument();
  });

  it('shows a manager the purchase target read-only, with no edit button', async () => {
    mockApi(routes({ withProfit: false, target: 40_000 }));
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, {
      me: meWith(managerMe, MANAGER_PERMISSIONS),
    });
    const creditTotal = (await screen.findByRole('heading', { name: 'Credit Total' })).closest(
      'section',
    ) as HTMLElement;
    await within(creditTotal).findByText('Monthly Purchase Target');
    // Manager sees the progress but no pencil edit control (owner-only).
    expect(within(creditTotal).queryByRole('button', { name: /Edit target/ })).toBeNull();
    expect(within(creditTotal).queryByRole('button', { name: /Set target/ })).toBeNull();
    // The target figure is still visible, read-only.
    expect(within(creditTotal).getByText(/40,000/)).toBeInTheDocument();
  });

  it('puts the owner’s "Edit target" control beside the "Monthly Purchase Target" heading, not below the progress bar', async () => {
    mockApi(routes({ target: 40_000 }));
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    const creditTotal = (await screen.findByRole('heading', { name: 'Credit Total' })).closest(
      'section',
    ) as HTMLElement;
    const heading = await within(creditTotal).findByText('Monthly Purchase Target');
    const editButton = await within(creditTotal).findByRole('button', { name: /Edit target/ });
    // Same row as the heading, not a separate line underneath it.
    expect(editButton.closest('div')).toBe(heading.closest('div'));
  });

  it('no longer shows "Customer Due" inside the Credit Total panel (it already has a home in Key Information)', async () => {
    mockApi(routes());
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    const creditTotal = (await screen.findByRole('heading', { name: 'Credit Total' })).closest(
      'section',
    ) as HTMLElement;
    await within(creditTotal).findByText('Customer Credit');
    expect(within(creditTotal).queryByText('Customer Due')).toBeNull();
  });

  it('credits the developer at the bottom of the Credit Total panel', async () => {
    mockApi(routes());
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    const creditTotal = (await screen.findByRole('heading', { name: 'Credit Total' })).closest(
      'section',
    ) as HTMLElement;
    expect(within(creditTotal).getByText('Developed by')).toBeInTheDocument();
    expect(within(creditTotal).getByText('CodeTox-IT Ltd.')).toBeInTheDocument();
    // The old loose "cash in hand" / "profit" notes no longer sit under the two figures.
    expect(within(creditTotal).queryByText(/profit, not cash/i)).toBeNull();
  });

  it('owner edits the target and PUTs the value to /dashboard/settings', async () => {
    const { calls } = mockApi({
      ...routes({ target: null }),
      [`PUT ${B}/dashboard/settings`]: () => json(200, { monthlyPurchaseTargetBags: 40_000 }),
    });
    renderInBusiness(<DashboardView slug="example-cement" businessId={BID} />, { me: ownerMe });
    const user = userEvent.setup();
    const creditTotal = (await screen.findByRole('heading', { name: 'Credit Total' })).closest(
      'section',
    ) as HTMLElement;
    await user.click(await within(creditTotal).findByRole('button', { name: /Set target/ }));
    const input = await within(creditTotal).findByPlaceholderText('e.g. 40,000');
    await user.type(input, '40000');
    await user.click(within(creditTotal).getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      const put = calls.find((c) => c.method === 'PUT' && c.path === `${B}/dashboard/settings`);
      expect(put?.body).toEqual({ monthlyPurchaseTargetBags: 40_000 });
    });
  });
});
