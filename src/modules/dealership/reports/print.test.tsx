import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@/core/auth/types';
import { OWNER_PERMISSIONS, business, managerMe } from '../../../../test/fixtures/me';
import { json, mockApi, renderInBusiness } from '../../../../test/settings-utils';
import { expectNoA11yViolations } from '../../../../test/utils';
import { B, BID, salesReportResponse } from './fixtures';
import { CombinedReport } from './combined-report';
import { PurchasesReport } from './purchases-report';
import { SalesReport } from './sales-report';
import { CombinedPrint } from './print/combined-print';
import { PurchasesPrint, SalesPrint } from './print/period-prints';
import { DuesPrint } from './print/snapshot-prints';
import type { CombinedReportResponse, PurchasesReportResponse } from './types';

const nav = vi.hoisted(() => ({ search: '', pathname: '/b/example-cement/reports/sales/print' }));
vi.mock('next/navigation', () => ({
  usePathname: () => nav.pathname,
  useSearchParams: () => new URLSearchParams(nav.search),
  useRouter: () => ({ replace: vi.fn() }),
}));

const printMock = vi.fn();
beforeEach(() => {
  nav.search = '';
  nav.pathname = '/b/example-cement/reports/sales/print';
  printMock.mockReset();
  vi.stubGlobal('print', printMock);
});
afterEach(() => vi.unstubAllGlobals());

const meWith = (permissions: string[]): Me => ({
  ...managerMe,
  businesses: [business({ permissions })],
});
const owner = meWith(OWNER_PERMISSIONS);

const party = { id: 'cu1', code: 'C-00001', nameEn: 'Sample Store One', nameBn: null };

describe('<SalesPrint>', () => {
  it('asks for every row of the month and prints it in the invoice look', async () => {
    nav.search = 'month=2026-11&groupBy=transaction&page=3';
    const api = mockApi({
      [`GET ${B}/reports/sales`]: () =>
        json(
          200,
          salesReportResponse({
            groupBy: 'transaction',
            items: [
              {
                key: 'd1',
                label: 'DEL-0001',
                code: 'DEL-0001',
                date: '2026-11-03',
                customer: party,
                quantity: '120',
                amount: '72000.00',
              },
            ],
            total: 1,
            pageSize: 2000,
          }),
        ),
    });
    const { container } = renderInBusiness(<SalesPrint slug="example-cement" businessId={BID} />, {
      me: owner,
    });

    expect(await screen.findByRole('heading', { name: 'Sales report' })).toBeInTheDocument();
    const url = api.calls.find((c) => c.path === `${B}/reports/sales`)!.url;
    expect(url).toContain('all=true');
    expect(url).toContain('from=2026-11-01&to=2026-11-30');
    expect(url).toContain('groupBy=transaction');
    // The period under the title and in the facts; who printed it; the business's printed head.
    expect(screen.getAllByText('November 2026').length).toBeGreaterThan(0);
    expect(screen.getByText(managerMe.user.name)).toBeInTheDocument();
    expect(screen.getByText('Example Cement')).toBeInTheDocument();
    const table = screen.getByRole('table', { name: 'Sales report' });
    expect(within(table).getByText('DEL-0001')).toBeInTheDocument();
    expect(within(table).getByText('Sample Store One')).toBeInTheDocument();
    expect(screen.getByText('Approved by')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to the report' })).toHaveAttribute(
      'href',
      '/b/example-cement/reports/sales?month=2026-11&groupBy=transaction&page=3',
    );

    await userEvent.click(screen.getByRole('button', { name: 'Print' }));
    expect(printMock).toHaveBeenCalledTimes(1);
    await expectNoA11yViolations(container);
  });

  it('says how many rows there are when one print cannot hold them, and prints nothing', async () => {
    mockApi({
      [`GET ${B}/reports/sales`]: () =>
        json(400, {
          statusCode: 400,
          code: 'REPORT_TOO_LARGE',
          message: 'Too many rows',
          details: { limit: 2000, total: 3500 },
        }),
    });
    renderInBusiness(<SalesPrint slug="example-cement" businessId={BID} />, { me: owner });
    expect(
      await screen.findByText(
        'This report has 3,500 rows, more than the 2,000 one print can hold. Choose a shorter period.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Print' })).not.toBeInTheDocument();
    expect(screen.queryByText('Too many rows')).not.toBeInTheDocument();
  });

  it('prints in Bengali', async () => {
    nav.search = 'month=2026-11';
    mockApi({ [`GET ${B}/reports/sales`]: () => json(200, salesReportResponse()) });
    renderInBusiness(<SalesPrint slug="example-cement" businessId={BID} />, {
      me: owner,
      locale: 'bn',
    });
    expect(await screen.findByRole('button', { name: 'প্রিন্ট' })).toBeInTheDocument();
    expect(screen.getAllByText('নভেম্বর ২০২৬').length).toBeGreaterThan(0);
  });
});

const purchasesResponse = (withCost: boolean): PurchasesReportResponse => ({
  from: '2026-11-01',
  to: '2026-11-30',
  groupBy: 'supplier',
  items: [
    {
      key: 'sp1',
      label: 'S-0001 Sample Mills',
      count: 2,
      quantity: '300',
      ...(withCost ? { amount: '150000.00' } : {}),
    },
  ],
  totalCount: 2,
  totalQuantity: '300',
  ...(withCost ? { totalAmount: '150000.00' } : {}),
  page: 1,
  pageSize: 10,
  total: 1,
});

const purchaseLines = (withCost: boolean): PurchasesReportResponse => ({
  from: '2026-11-01',
  to: '2026-11-30',
  groupBy: 'transaction',
  items: [
    { name: 'Cement Bag', quantity: '200', unitPrice: '500.00', amount: '100000.00' },
    { name: 'Bulk Cement', quantity: '10', unitPrice: '9000.00', amount: '90000.00' },
  ].map((line, index) => ({
    key: `pi${String(index)}`,
    label: 'PUR-0001',
    count: 1,
    code: 'PUR-0001',
    date: '2026-11-03',
    supplier: { id: 'sp1', code: 'S-0001', nameEn: 'Sample Mills', nameBn: null },
    product: {
      id: `p${String(index)}`,
      code: `P-0${String(index)}`,
      nameEn: line.name,
      nameBn: null,
      unitKey: 'bag',
    },
    quantity: line.quantity,
    ...(withCost ? { unitPrice: line.unitPrice, amount: line.amount } : {}),
  })),
  totalCount: 1,
  totalQuantity: '210',
  ...(withCost ? { totalAmount: '190000.00' } : {}),
  page: 1,
  pageSize: 10,
  total: 2,
});

describe('purchase report', () => {
  it('opens on one line per product with its unit price, and no supplier column', async () => {
    const api = mockApi({ [`GET ${B}/reports/purchases`]: () => json(200, purchaseLines(true)) });
    const { container } = renderInBusiness(
      <PurchasesReport slug="example-cement" businessId={BID} />,
      { me: owner },
    );
    const row = await screen.findByRole('row', { name: /Bulk Cement/ });
    expect(row).toHaveTextContent('৳9,000');
    expect(row).toHaveTextContent('৳90,000');
    expect(screen.getByRole('columnheader', { name: 'Unit price' })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Supplier' })).not.toBeInTheDocument();
    expect(screen.queryByText('Sample Mills')).not.toBeInTheDocument();
    expect(api.calls[0]!.url).toContain('groupBy=transaction');
    await expectNoA11yViolations(container);
  });

  it('has no unit price or amount without the cost', async () => {
    mockApi({ [`GET ${B}/reports/purchases`]: () => json(200, purchaseLines(false)) });
    renderInBusiness(<PurchasesReport slug="example-cement" businessId={BID} />, { me: owner });
    await screen.findByRole('row', { name: /Bulk Cement/ });
    expect(screen.queryByRole('columnheader', { name: 'Unit price' })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Amount' })).not.toBeInTheDocument();
  });

  it('prints the lines with product and unit price, without the supplier', async () => {
    nav.pathname = '/b/example-cement/reports/purchases/print';
    mockApi({ [`GET ${B}/reports/purchases`]: () => json(200, purchaseLines(true)) });
    renderInBusiness(<PurchasesPrint slug="example-cement" businessId={BID} />, { me: owner });
    const table = await screen.findByRole('table', { name: 'Purchase report' });
    expect(within(table).getByRole('columnheader', { name: 'Unit price' })).toBeInTheDocument();
    expect(within(table).getByRole('columnheader', { name: 'Product' })).toBeInTheDocument();
    expect(within(table).queryByRole('columnheader', { name: 'Supplier' })).toBeNull();
    expect(within(table).getByText('৳500')).toBeInTheDocument();
    expect(within(table).getByText('৳1,90,000')).toBeInTheDocument();
  });

  it('shows bags but no money column when the API leaves the cost out', async () => {
    nav.search = 'groupBy=supplier';
    mockApi({ [`GET ${B}/reports/purchases`]: () => json(200, purchasesResponse(false)) });
    const { container } = renderInBusiness(
      <PurchasesReport slug="example-cement" businessId={BID} />,
      { me: owner },
    );
    expect(await screen.findByText('S-0001 Sample Mills')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Quantity' })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Amount' })).not.toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('prints the amount and its total when the API sends them', async () => {
    nav.search = 'groupBy=supplier&range=fiscalYear&fy=2025';
    nav.pathname = '/b/example-cement/reports/purchases/print';
    const api = mockApi({
      [`GET ${B}/reports/purchases`]: () => json(200, purchasesResponse(true)),
    });
    renderInBusiness(<PurchasesPrint slug="example-cement" businessId={BID} />, { me: owner });
    const table = await screen.findByRole('table', { name: 'Purchase report' });
    expect(within(table).getByRole('columnheader', { name: 'Amount' })).toBeInTheDocument();
    expect(within(table).getAllByText('৳1,50,000')).toHaveLength(2);
    expect(api.calls[0]!.url).toContain('from=2025-07-01&to=2026-06-30');
  });
});

const combined = (overrides: Partial<CombinedReportResponse> = {}): CombinedReportResponse => ({
  from: '2026-11-03',
  to: '2026-11-03',
  detail: 'transaction',
  totals: {
    salesAmount: '72000.00',
    salesQuantity: '120',
    deliveryCount: 1,
    collectionAmount: '5000.00',
    collectionCount: 1,
    collectionByMethod: [{ key: 'cash', count: 1, amount: '5000.00' }],
    expenseAmount: '300.00',
    expenseCount: 1,
    expenseByCategory: [{ key: 'ec1', label: 'Transport', count: 1, amount: '300.00' }],
  },
  transactions: {
    deliveries: [
      {
        id: 'd1',
        code: 'DEL-0001',
        date: '2026-11-03',
        customer: party,
        quantity: '120',
        amount: '72000.00',
      },
    ],
    collections: [
      {
        id: 'c1',
        code: 'COL-0001',
        date: '2026-11-03',
        customer: party,
        method: 'cash',
        amount: '5000.00',
      },
    ],
    expenses: [
      {
        id: 'e1',
        code: 'EXP-0001',
        date: '2026-11-03',
        category: 'Transport',
        method: 'cash',
        amount: '300.00',
        note: null,
      },
    ],
  },
  ...overrides,
});

describe('combined report', () => {
  it('lists every record of a day; parts the API left out are not shown at all', async () => {
    nav.search = 'range=day&date=2026-11-03';
    const api = mockApi({ [`GET ${B}/reports/combined`]: () => json(200, combined()) });
    const { container } = renderInBusiness(
      <CombinedReport slug="example-cement" businessId={BID} />,
      { me: owner },
    );
    expect(await screen.findByText('DEL-0001')).toBeInTheDocument();
    expect(api.calls[0]!.url).toContain('from=2026-11-03&to=2026-11-03');
    expect(screen.getByRole('heading', { name: 'Deliveries (sales)' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Collections' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Profit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Purchases' })).not.toBeInTheDocument();
    expect(screen.queryByText('Customer due at the end')).not.toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('adds an opening row to each table and shows advance apart from due', async () => {
    nav.search = 'range=day&date=2026-11-03';
    const base = combined();
    mockApi({
      [`GET ${B}/reports/combined`]: () =>
        json(
          200,
          combined({
            totals: { ...base.totals, dueAtEnd: '8000.00', advanceAtEnd: '5000.00' },
            openingRow: {
              key: 'opening',
              salesAmount: '11000.00',
              salesQuantity: '20',
              collectionAmount: '6000.00',
              expenseAmount: '700.00',
            },
          }),
        ),
    });
    renderInBusiness(<CombinedReport slug="example-cement" businessId={BID} />, { me: owner });
    await screen.findByText('DEL-0001');
    const openings = screen.getAllByRole('row', { name: /Opening Balance/ });
    expect(openings).toHaveLength(3); // deliveries, collections, expenses
    expect(openings[0]).toHaveTextContent('৳11,000');
    expect(openings[1]).toHaveTextContent('৳6,000');
    expect(openings[2]).toHaveTextContent('৳700');
    expect(screen.getByText('Customer due at the end')).toBeInTheDocument();
    // The advance card: its label and its own figure, apart from the due.
    let card = screen.getByText('Customer advance at the end').parentElement;
    while (card && !card.textContent?.includes('৳')) card = card.parentElement;
    expect(card).toHaveTextContent('৳5,000');
    expect(card).not.toHaveTextContent('৳8,000');
  });

  const owedToSuppliers: NonNullable<CombinedReportResponse['suppliers']> = {
    totals: {
      dueAtStart: '49000.00',
      advanceAtStart: '3000.00',
      opening: '46000.00',
      purchased: '9000.00',
      paidAtPurchase: '500.00',
      paidLater: '1500.00',
      paid: '2000.00',
      closing: '53000.00',
      dueAtEnd: '56000.00',
      dueCount: 1,
      advanceAtEnd: '3000.00',
      advanceCount: 1,
    },
    items: [
      {
        supplier: { id: 's1', code: 'S-001', nameEn: 'Sample Mill', nameBn: 'নমুনা মিল' },
        opening: '49000.00',
        purchased: '9000.00',
        paid: '2000.00',
        closing: '56000.00',
      },
      {
        supplier: { id: 's2', code: 'S-002', nameEn: 'Paid Ahead', nameBn: 'অগ্রিম' },
        opening: '-3000.00',
        purchased: '0.00',
        paid: '0.00',
        closing: '-3000.00',
      },
    ],
  };

  it('suppliers: what all of them are owed, then one by one, an advance named as such', async () => {
    nav.search = 'range=day&date=2026-11-03';
    mockApi({
      [`GET ${B}/reports/combined`]: () => json(200, combined({ suppliers: owedToSuppliers })),
    });
    const { container } = renderInBusiness(
      <CombinedReport slug="example-cement" businessId={BID} />,
      { me: owner },
    );
    const due = (await screen.findByText('Supplier due at the end')).closest('article')!;
    expect(due).toHaveTextContent('৳56,000');
    expect(due).toHaveTextContent('Owed to 1 supplier');
    expect(screen.getByText('Paid in this period').closest('article')).toHaveTextContent(
      '৳2,000At purchase ৳500 · afterwards ৳1,500',
    );
    expect(screen.getByRole('row', { name: /Sample Mill/ })).toHaveTextContent(
      'Sample Mill (S-001)৳49,000৳9,000৳2,000৳56,000',
    );
    expect(screen.getByRole('row', { name: /Paid Ahead/ })).toHaveTextContent('৳3,000 (advance)');
    expect(screen.getByRole('row', { name: /advance deducted/ })).toHaveTextContent(
      '৳46,000৳9,000৳2,000৳53,000',
    );
    await expectNoA11yViolations(container);
  });

  it('suppliers are on the printed sheet too, and nowhere when the API leaves them out', async () => {
    nav.search = 'range=day&date=2026-11-03';
    nav.pathname = '/b/example-cement/reports/combined/print';
    let suppliers: CombinedReportResponse['suppliers'] = owedToSuppliers;
    mockApi({ [`GET ${B}/reports/combined`]: () => json(200, combined({ suppliers })) });
    const first = renderInBusiness(<CombinedPrint slug="example-cement" businessId={BID} />, {
      me: owner,
    });
    const table = await screen.findByRole('table', { name: 'Supplier by supplier' });
    expect(within(table).getByRole('row', { name: /Sample Mill/ })).toHaveTextContent('৳56,000');
    expect(screen.getByText('Supplier due at the end')).toBeInTheDocument();
    first.unmount();

    suppliers = undefined;
    renderInBusiness(<CombinedPrint slug="example-cement" businessId={BID} />, { me: owner });
    await screen.findByRole('heading', { name: 'Combined report' });
    expect(screen.queryByText('Supplier due at the end')).not.toBeInTheDocument();
  });

  it('shows profit, cash and due when the API sends them, and month rows for a year', async () => {
    nav.search = 'range=fiscalYear&fy=2025';
    mockApi({
      [`GET ${B}/reports/combined`]: () =>
        json(
          200,
          combined({
            from: '2025-07-01',
            to: '2026-06-30',
            detail: 'month',
            transactions: undefined,
            rows: [
              {
                key: '2025-07',
                salesAmount: '72000.00',
                salesQuantity: '120',
                collectionAmount: '5000.00',
                expenseAmount: '300.00',
                commissionAmount: '900.00',
              },
            ],
            totals: {
              ...combined().totals,
              commissionAmount: '900.00',
              commissionCount: 1,
              dueAtEnd: '67000.00',
              profit: {
                sales: '72000.00',
                cogs: '60000.00',
                grossProfit: '12000.00',
                expenses: '1200.00',
                commission: '900.00',
                netProfit: '11700.00',
                cashFlowNet: '-35300.00',
                bridge: {
                  creditSales: '67000.00',
                  stockBuildUp: '-20000.00',
                  manualNet: '0.00',
                  financingNet: '0.00',
                },
                costComplete: true,
              },
              cash: { opening: '0.00', in: '5000.00', out: '300.00', closing: '4700.00' },
            },
          }),
        ),
    });
    renderInBusiness(<CombinedReport slug="example-cement" businessId={BID} />, { me: owner });
    expect(
      await screen.findByRole('heading', { name: 'Profit and cash, side by side' }),
    ).toBeInTheDocument();
    // Net profit, and the Accounts page's net cash flow beside it, so the two can be compared.
    // Each appears twice: once in the profit block, once as a line of the reconciliation.
    expect(screen.getAllByText('৳11,700')).toHaveLength(2);
    expect(screen.getAllByText('-৳35,300')).toHaveLength(2);
    // The cost-of-goods-sold tile is gone; its figure is now the working under gross profit.
    expect(screen.queryByText('Cost of goods sold')).not.toBeInTheDocument();
    expect(screen.getByText('Sales ৳72,000 − cost of goods sold ৳60,000')).toBeInTheDocument();
    // And the whole difference between the two headline figures is spelled out.
    expect(
      screen.getByRole('heading', { name: 'From profit to cash: where the difference comes from' }),
    ).toBeInTheDocument();
    expect(screen.getByText('− Sold on credit')).toBeInTheDocument();
    expect(screen.getByText('− Stock built up')).toBeInTheDocument();
    expect(screen.getByText('− Manual entries')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Cash and bank' })).toBeInTheDocument();
    expect(screen.getByText('Customer due at the end')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Month by month' })).toBeInTheDocument();
    expect(screen.getByText('July 2025')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Commission' })).toBeInTheDocument();
  });

  it('prints the same sections on the sheet', async () => {
    nav.search = 'range=day&date=2026-11-03';
    nav.pathname = '/b/example-cement/reports/combined/print';
    mockApi({ [`GET ${B}/reports/combined`]: () => json(200, combined()) });
    renderInBusiness(<CombinedPrint slug="example-cement" businessId={BID} />, { me: owner });
    expect(await screen.findByRole('heading', { name: 'Combined report' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Deliveries (sales)' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Expenses' })).toBeInTheDocument();
    expect(screen.getByText('Every record of the period')).toBeInTheDocument();
  });
});

describe('<DuesPrint>', () => {
  it('prints every customer as of today', async () => {
    nav.pathname = '/b/example-cement/reports/dues/print';
    const api = mockApi({
      [`GET ${B}/reports/dues`]: () =>
        json(200, {
          items: [
            {
              ...party,
              currentBalance: '500.00',
              dueAmount: '500.00',
              advanceAmount: '0.00',
              aging: { d0To7: '500.00', d8To30: '0.00', d30Plus: '0.00' },
            },
          ],
          totalDue: '500.00',
          totalAdvance: '0.00',
          page: 1,
          pageSize: 2000,
          total: 1,
        }),
    });
    renderInBusiness(<DuesPrint slug="example-cement" businessId={BID} />, { me: owner });
    expect(await screen.findByRole('heading', { name: 'Dues report' })).toBeInTheDocument();
    expect(api.calls[0]!.url).toContain('all=true');
    expect(screen.getByText('As of:')).toBeInTheDocument();
    expect(screen.getByText('Sample Store One')).toBeInTheDocument();
    // Many columns: printed across the page, the totals boxed above the table.
    expect(document.querySelector('.print-wide')).not.toBeNull();
    const kpis = document.querySelector('[data-sheet-kpis]') as HTMLElement;
    expect(within(kpis).getByText('Total due')).toBeInTheDocument();
    expect(within(kpis).getByText('Customers listed')).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Dues report' })).toHaveAttribute('data-compact');
  });
});

describe('"vs last period"', () => {
  const comparison = {
    from: '2026-10-01',
    to: '2026-10-19',
    totalAmount: '100000.00',
    totalQuantity: '200',
    totalCount: 4,
    change: { totalAmount: '20.0', totalQuantity: '0.0', totalCount: null },
  };

  it('each sales card says how it moved against the same days of the month before', async () => {
    nav.pathname = '/b/example-cement/reports/sales';
    mockApi({
      [`GET ${B}/reports/sales`]: () =>
        json(200, salesReportResponse({ totalCount: 2, comparison })),
    });
    const { container } = renderInBusiness(<SalesReport slug="example-cement" businessId={BID} />, {
      me: owner,
    });
    const amount = await screen.findByRole('article', { name: 'Total amount' });
    expect(amount).toHaveTextContent('৳1,20,000');
    expect(amount).toHaveTextContent('20% vs last period');
    expect(screen.getByRole('article', { name: 'Total quantity' })).toHaveTextContent(
      'Same as last period',
    );
    // Nothing to compare with: no line at all.
    expect(screen.getByRole('article', { name: 'Deliveries' })).not.toHaveTextContent(
      'last period',
    );
    expect(screen.getByRole('row', { name: /Total/ })).toHaveTextContent('৳1,20,000');
    await expectNoA11yViolations(container);
  });

  it('the printed sheet boxes the totals with their change', async () => {
    nav.search = 'month=2026-11';
    mockApi({
      [`GET ${B}/reports/sales`]: () =>
        json(200, salesReportResponse({ totalCount: 2, comparison, pageSize: 2000 })),
    });
    renderInBusiness(<SalesPrint slug="example-cement" businessId={BID} />, { me: owner });
    await screen.findByRole('heading', { name: 'Sales report' });
    const kpis = document.querySelector('[data-sheet-kpis]') as HTMLElement;
    expect(kpis).toHaveTextContent('৳1,20,000');
    expect(kpis).toHaveTextContent('↑ 20% vs last period');
    expect(kpis).toHaveTextContent('Same as last period');
    // A sales sheet has few columns: portrait, normal type.
    expect(document.querySelector('.print-wide')).toBeNull();
    expect(screen.getByRole('table', { name: 'Sales report' })).not.toHaveAttribute('data-compact');
  });

  it('combined: the cards carry the change and a trend line; day rows of a week are not a table', async () => {
    nav.search = 'range=day&date=2026-11-03';
    nav.pathname = '/b/example-cement/reports/combined';
    mockApi({
      [`GET ${B}/reports/combined`]: () =>
        json(
          200,
          combined({
            from: '2026-11-01',
            to: '2026-11-03',
            rows: ['2026-11-01', '2026-11-02', '2026-11-03'].map((key, index) => ({
              key,
              salesAmount: `${(index + 1) * 1000}.00`,
              salesQuantity: '2',
              collectionAmount: '0.00',
              expenseAmount: '100.00',
            })),
            previous: { from: '2026-10-29', to: '2026-10-31' },
            change: { salesAmount: '50.0', expenseAmount: '10.0', collectionAmount: null },
          }),
        ),
    });
    renderInBusiness(<CombinedReport slug="example-cement" businessId={BID} />, { me: owner });
    const sales = await screen.findByRole('article', { name: 'Sales' });
    expect(sales).toHaveTextContent('50% vs last period');
    expect(sales.querySelector('[data-sparkline]')).not.toBeNull();
    const expenses = screen.getByRole('article', { name: 'Expenses' });
    // More spending is bad news: red.
    expect(within(expenses).getByText(/10% vs last period/).className).toContain('--dash-danger');
    expect(screen.queryByRole('heading', { name: 'Day by day' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Deliveries (sales)' })).toBeInTheDocument();
  });
});
