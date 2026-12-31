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
} from '../../../../test/fixtures/me';
import { apiError, json, mockApi, renderInBusiness } from '../../../../test/settings-utils';
import { choose, clickMoreItem, expectNoA11yViolations, openMore } from '../../../../test/utils';
import {
  B,
  BID,
  DECIMAL_UNIT,
  WHOLE_UNIT,
  customerRecord,
  customerRef,
  order,
  orderSummary,
  page,
  productRecord,
  salesSummary,
  unitsRoute,
  type UnitFixture,
} from './fixtures';
import { OrderDetail } from './orders/order-detail';
import { OrderForm } from './orders/order-form';
import { OrdersList } from './orders/orders-list';

const nav = vi.hoisted(() => ({
  search: '',
  replace: vi.fn(),
  push: vi.fn(),
  back: vi.fn(),
  prefetch: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: nav.replace,
    push: nav.push,
    back: nav.back,
    prefetch: nav.prefetch,
    refresh: vi.fn(),
  }),
  usePathname: () => '/b/example-cement/sales',
  useSearchParams: () => new URLSearchParams(nav.search),
}));
beforeEach(() => {
  nav.search = '';
  nav.replace.mockReset();
  nav.push.mockReset();
  nav.prefetch.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const meWith = (permissions: string[]): Me => ({
  ...managerMe,
  businesses: [business({ permissions })],
});
const managerP = meWith([...MANAGER_PERMISSIONS, 'change.request', 'change.view.own']);
const ownerP = meWith(OWNER_PERMISSIONS);
const salesmanP = meWith([...SALESMAN_PERMISSIONS, 'change.request', 'change.view.own']);

const routes = (unit: UnitFixture) => ({
  [`GET ${B}/product-units`]: unitsRoute(unit),
  [`GET ${B}/products`]: () =>
    json(200, page([productRecord(unit), productRecord(unit, 'p2', 'P-0002')])),
  [`GET ${B}/customers`]: () => json(200, page([customerRecord()])),
  [`GET ${B}/collection-methods`]: () => json(200, { items: ['cash', 'bkash'] }),
  [`GET ${B}/collections`]: () => json(200, page([])),
  // The KPI cards on <OrdersList>: one request for all six.
  [`GET ${B}/orders/summary`]: () => json(200, salesSummary()),
});

describe('<OrdersList>', () => {
  it('manager: rows, filters in the URL, New order link, prefetch on hover', async () => {
    nav.search = 'status=open&page=2';
    const { calls } = mockApi({
      ...routes(WHOLE_UNIT),
      [`GET ${B}/orders`]: () => json(200, page([orderSummary()])),
    });
    const { container } = renderInBusiness(<OrdersList slug="example-cement" businessId={BID} />, {
      me: managerP,
    });
    const row = (await screen.findByRole('rowheader', { name: 'ORD-0001' })).closest('tr')!;
    expect(row).toHaveTextContent('Sample Store One');
    expect(row).toHaveTextContent('100');
    expect(row).toHaveTextContent('60');
    expect(row).toHaveTextContent('৳56,500');
    expect(row).toHaveTextContent('Part delivered');
    expect(screen.getByRole('link', { name: 'New order' })).toHaveAttribute(
      'href',
      `${B}/sales/new`,
    );
    expect(calls.find((c) => c.path === `${B}/orders` && c.url.includes('status=open'))!.url).toBe(
      '/api/v1/b/example-cement/orders?page=2&status=open',
    );
    await userEvent.hover(row);
    expect(nav.prefetch).toHaveBeenCalledWith(`${B}/sales/o1`);
    await userEvent.selectOptions(screen.getByLabelText('Delivery'), 'delivered');
    expect(nav.replace).toHaveBeenLastCalledWith('/b/example-cement/sales?status=delivered', {
      scroll: false,
    });
    await expectNoA11yViolations(container);
  });

  it('manager: six KPI cards from one request, beside the one for the list', async () => {
    const { calls } = mockApi({
      ...routes(WHOLE_UNIT),
      [`GET ${B}/orders`]: () => json(200, page([orderSummary()])),
    });
    renderInBusiness(<OrdersList slug="example-cement" businessId={BID} />, { me: managerP });
    await screen.findByRole('rowheader', { name: 'ORD-0001' });
    const tile = (label: string) =>
      within(screen.getByText(label).closest('[class*="rounded-card"]')!);
    expect(tile("Today's Sales").getByText('৳27,133')).toBeInTheDocument();
    expect(tile("This Month's Sales").getByText('৳81,942')).toBeInTheDocument();
    expect(tile("This Month's Sales").getByText('Quantity: 126')).toBeInTheDocument();
    expect(tile("This FY's Sales").getByText('৳2,79,692')).toBeInTheDocument();
    expect(tile('Total Sales').getByText('৳17,25,223')).toBeInTheDocument();
    const orders = tile('Total Orders');
    expect(orders.getByText('17')).toBeInTheDocument();
    expect(orders.getByText('This month: 9 · This FY: 12')).toBeInTheDocument();
    const deliveries = tile('Total Deliveries');
    expect(deliveries.getByText('13')).toBeInTheDocument();
    expect(deliveries.getByText('This month: 5 · This FY: 8')).toBeInTheDocument();
    // Beside them only the territory filter's options (a small master-data list, cached).
    expect(calls.map((c) => c.path).sort()).toEqual([
      `${B}/orders`,
      `${B}/orders/summary`,
      `${B}/territory`,
    ]);
    // Pages are fetched ahead when someone points at a row, never just because the page opened.
    expect(nav.prefetch).not.toHaveBeenCalled();
  });

  it('salesman: only the order-count card, since the API sends no other group', async () => {
    mockApi({
      ...routes(WHOLE_UNIT),
      [`GET ${B}/orders`]: () => json(200, page([orderSummary()])),
      [`GET ${B}/orders/summary`]: () =>
        json(200, salesSummary({ sales: undefined, deliveries: undefined })),
    });
    renderInBusiness(<OrdersList slug="example-cement" businessId={BID} />, {
      me: meWith(['sale.view.own', 'sale.create', 'customer.view']),
    });
    await screen.findByRole('rowheader', { name: 'ORD-0001' });
    const tile = (label: string) =>
      within(screen.getByText(label).closest('[class*="rounded-card"]')!);
    expect(tile('Total Orders').getByText('17')).toBeInTheDocument();
    expect(screen.queryByText("Today's Sales")).not.toBeInTheDocument();
    expect(screen.queryByText('Total Sales')).not.toBeInTheDocument();
    expect(screen.queryByText('Total Deliveries')).not.toBeInTheDocument();
  });

  it('neither the cards nor the list wait for the other', async () => {
    let sendList: (r: Response) => void = () => {};
    let sendCards: (r: Response) => void = () => {};
    mockApi({
      ...routes(WHOLE_UNIT),
      [`GET ${B}/orders`]: () => new Promise<Response>((r) => (sendList = r)),
    });
    const list = <OrdersList slug="example-cement" businessId={BID} />;
    const first = renderInBusiness(list, { me: managerP });
    expect(await screen.findByText('৳27,133')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    await act(async () => sendList(json(200, page([orderSummary()]))));
    expect(await screen.findByRole('rowheader', { name: 'ORD-0001' })).toBeInTheDocument();
    first.unmount();

    mockApi({
      ...routes(WHOLE_UNIT),
      [`GET ${B}/orders`]: () => json(200, page([orderSummary()])),
      [`GET ${B}/orders/summary`]: () => new Promise<Response>((r) => (sendCards = r)),
    });
    renderInBusiness(list, { me: managerP });
    expect(await screen.findByRole('rowheader', { name: 'ORD-0001' })).toBeInTheDocument();
    expect(screen.queryByText('Total Sales')).not.toBeInTheDocument();
    await act(async () => sendCards(json(200, salesSummary())));
    expect(await screen.findByText('৳27,133')).toBeInTheDocument();
  });

  it('cards that fail say so and can be asked for again; the list stays', async () => {
    let answer = () => apiError(500, 'INTERNAL_ERROR');
    mockApi({
      ...routes(WHOLE_UNIT),
      [`GET ${B}/orders`]: () => json(200, page([orderSummary()])),
      [`GET ${B}/orders/summary`]: () => answer(),
    });
    renderInBusiness(<OrdersList slug="example-cement" businessId={BID} />, { me: managerP });
    const retry = await screen.findByRole('button', { name: 'Try again' });
    expect(screen.getByRole('rowheader', { name: 'ORD-0001' })).toBeInTheDocument();
    answer = () => json(200, salesSummary());
    await userEvent.click(retry);
    expect(await screen.findByText('৳27,133')).toBeInTheDocument();
  });

  /**
   * Loading must change shape once, not twice: the route's `loading.tsx` shows no skeleton at all
   * (see src/core/ui/loading-shape.test.tsx), so while the list loads the page's own skeleton is
   * the only busy region on screen.
   */
  it('shows exactly one skeleton while loading, in the shape of the list', () => {
    mockApi({
      ...routes(WHOLE_UNIT),
      [`GET ${B}/orders`]: () => new Promise<Response>(() => {}),
    });
    const { container } = renderInBusiness(<OrdersList slug="example-cement" businessId={BID} />, {
      me: managerP,
    });
    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('no total column when the API sends no amount; no New order without sale.create', async () => {
    mockApi({
      ...routes(WHOLE_UNIT),
      [`GET ${B}/orders`]: () => json(200, page([orderSummary({}, false)])),
      // This viewer has neither report.view nor delivery.view: the API sends only the orders group.
      [`GET ${B}/orders/summary`]: () =>
        json(200, salesSummary({ sales: undefined, deliveries: undefined })),
    });
    const { container } = renderInBusiness(<OrdersList slug="example-cement" businessId={BID} />, {
      me: meWith(['sale.view.all', 'customer.view']),
    });
    await screen.findByRole('rowheader', { name: 'ORD-0001' });
    expect(screen.queryByRole('columnheader', { name: 'Total' })).not.toBeInTheDocument();
    expect(container).not.toHaveTextContent('৳');
    expect(screen.queryByRole('link', { name: 'New order' })).not.toBeInTheDocument();
  });

  it('customer filter: pick one → customerId in the URL (Bengali)', async () => {
    mockApi({ ...routes(WHOLE_UNIT), [`GET ${B}/orders`]: () => json(200, page([])) });
    renderInBusiness(<OrdersList slug="example-cement" businessId={BID} />, {
      me: managerP,
      locale: 'bn',
    });
    expect(await screen.findByText('এখনো কোনো অর্ডার নেই')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /^গ্রাহক/ }));
    await choose(/গ্রাহক/, /C-00001/);
    expect(nav.replace).toHaveBeenLastCalledWith('/b/example-cement/sales?customerId=cu1', {
      scroll: false,
    });
  });
});

/** Every form is tried with a whole-number unit and with a decimal one. */
describe.each([WHOLE_UNIT, DECIMAL_UNIT])('<OrderForm> with $nameEn', (unit) => {
  const addLine = async () => choose(/Add a product/, /P-0001 Sample Product One/);
  const pickCustomer = async () => choose(/Customer/, /C-00001/);

  it(`sends strings, shows exact totals, one request per double click`, async () => {
    let resolve: (r: Response) => void = () => {};
    const { calls } = mockApi({
      ...routes(unit),
      [`POST ${B}/orders`]: () => new Promise<Response>((r) => (resolve = r)),
    });
    renderInBusiness(<OrderForm slug="example-cement" businessId={BID} />, { me: managerP });
    await pickCustomer();
    await addLine();
    const qty = screen.getByLabelText(`Quantity (${unit.nameEn})`);
    await userEvent.type(qty, unit.good);
    expect(qty).toHaveAttribute('inputmode', unit.decimals > 0 ? 'decimal' : 'numeric');
    await userEvent.type(screen.getByLabelText('Unit price'), '565');
    // Line total and order total are shown for checking only, computed on strings.
    const expected = unit === WHOLE_UNIT ? '৳56,500' : '৳5,933';
    expect(screen.getAllByText(expected).length).toBeGreaterThan(0);
    // Deliver within 5 days: the date is the order date + 5; the coarse window is one_week.
    const days = screen.getByLabelText(/Deliver within/);
    expect(days).toHaveValue('2');
    // "Promised by" shows order date + 2 days in its own read-only box.
    expect(screen.getByRole('status', { name: 'Promised by' })).not.toHaveTextContent('—');
    await userEvent.clear(days);
    await userEvent.type(days, '5');
    await userEvent.dblClick(screen.getByRole('button', { name: 'Save' }));
    const posts = calls.filter((c) => c.method === 'POST');
    expect(posts).toHaveLength(1);
    expect(posts[0]!.body).toEqual({
      customerId: 'cu1',
      deliveryWindow: 'one_week',
      deliverBy: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      orderDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      items: [{ productId: 'p1', quantity: unit.good, unitPrice: '565' }],
    });
    expect(posts[0]!.headers.get('Idempotency-Key')).toMatch(/^[\w-]{8,64}$/);
    await act(async () => resolve(json(201, order(unit, { id: 'o9' }))));
    expect(nav.push).toHaveBeenCalledWith('/b/example-cement/sales/o9?saved=created');
  });

  it(`refuses a quantity that breaks the unit's rule and keeps what was typed`, async () => {
    const { calls } = mockApi({ ...routes(unit) });
    renderInBusiness(<OrderForm slug="example-cement" businessId={BID} />, { me: managerP });
    await pickCustomer();
    await addLine();
    const qty = screen.getByLabelText(`Quantity (${unit.nameEn})`);
    await userEvent.type(qty, unit.bad);
    await userEvent.type(screen.getByLabelText('Unit price'), '565');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(
      await screen.findByText('Enter a quantity above zero that fits the unit’s rule.'),
    ).toBeInTheDocument();
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0);
    expect(qty).toHaveValue(unit.bad);
  });
});

describe('<OrderForm> rules of its own', () => {
  it('a customer must be chosen; only active customers are offered', async () => {
    const { calls } = mockApi({ ...routes(WHOLE_UNIT) });
    renderInBusiness(<OrderForm slug="example-cement" businessId={BID} />, { me: managerP });
    await userEvent.click(await screen.findByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Choose a customer.')).toBeInTheDocument();
    // The picker asks for active customers only: no `active=all` for a new order.
    expect(calls.find((c) => c.path === `${B}/customers`)!.url).not.toContain('active=all');
  });

  it('an advance is sent as a second collection, with its own key', async () => {
    const { calls } = mockApi({
      ...routes(WHOLE_UNIT),
      [`POST ${B}/orders`]: () => json(201, order(WHOLE_UNIT, { id: 'o9' })),
      [`POST ${B}/collections`]: () => json(201, { id: 'col9' }),
    });
    renderInBusiness(<OrderForm slug="example-cement" businessId={BID} />, { me: managerP });
    await choose(/Customer/, /C-00001/);
    await choose(/Add a product/, /P-0001/);
    await userEvent.type(screen.getByLabelText('Quantity (Bag)'), '100');
    await userEvent.type(screen.getByLabelText('Unit price'), '565');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Take an advance now' }));
    await userEvent.type(screen.getByLabelText('Amount'), '20000');
    // Methods come from the business's own list, never from code.
    await userEvent.selectOptions(screen.getByLabelText('Method'), 'bkash');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    const posts = calls.filter((c) => c.method === 'POST');
    expect(posts.map((p) => p.path)).toEqual([`${B}/orders`, `${B}/collections`]);
    expect(posts[1]!.body).toEqual({
      customerId: 'cu1',
      orderId: 'o9',
      method: 'bkash',
      amount: '20000',
    });
    expect(posts[1]!.headers.get('Idempotency-Key')).not.toBe(
      posts[0]!.headers.get('Idempotency-Key'),
    );
    expect(nav.push).toHaveBeenCalledWith('/b/example-cement/sales/o9?saved=created');
  });

  it('a bank advance must name one of the active bank accounts', async () => {
    const bank = (id: string, last4: string, over = {}) => ({
      id,
      channel: 'bank',
      bankName: 'Example Bank',
      branchName: 'Main',
      accountName: 'Example Traders',
      numberLast4: last4,
      note: null,
      isActive: true,
      version: 1,
      createdAt: '2026-12-01T00:00:00.000Z',
      ...over,
    });
    const { calls } = mockApi({
      ...routes(WHOLE_UNIT),
      [`GET ${B}/collection-methods`]: () => json(200, { items: ['cash', 'bank', 'bkash'] }),
      [`GET ${B}/payment-accounts`]: () =>
        json(200, {
          items: [
            bank('pa1', '1111'),
            bank('pa2', '2222'),
            bank('pa3', '3333', { isActive: false }),
            bank('pa4', '4444', { channel: 'bkash', bankName: null }),
          ],
          channels: ['bank', 'bkash'],
        }),
      [`POST ${B}/orders`]: () => json(201, order(WHOLE_UNIT, { id: 'o9' })),
      [`POST ${B}/collections`]: () => json(201, { id: 'col9' }),
    });
    renderInBusiness(<OrderForm slug="example-cement" businessId={BID} />, { me: managerP });
    await choose(/Customer/, /C-00001/);
    await choose(/Add a product/, /P-0001/);
    await userEvent.type(screen.getByLabelText('Quantity (Bag)'), '100');
    await userEvent.type(screen.getByLabelText('Unit price'), '565');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Take an advance now' }));
    await userEvent.type(screen.getByLabelText('Amount'), '20000');
    // Cash goes into no account.
    await userEvent.selectOptions(screen.getByLabelText('Method'), 'cash');
    expect(screen.queryByLabelText('Account')).not.toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText('Method'), 'bank');
    const account = await screen.findByLabelText('Account');
    expect(within(account).getAllByRole('option')).toHaveLength(3);
    // Nothing is saved, not even the order, until the account is chosen.
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(account).toHaveAttribute('aria-invalid', 'true');
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0);

    await userEvent.selectOptions(account, 'pa2');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    const posts = calls.filter((c) => c.method === 'POST');
    expect(posts.map((p) => p.path)).toEqual([`${B}/orders`, `${B}/collections`]);
    expect(posts[1]!.body).toEqual({
      customerId: 'cu1',
      orderId: 'o9',
      method: 'bank',
      accountId: 'pa2',
      amount: '20000',
    });
  });

  it('a failed advance keeps the order and says so', async () => {
    mockApi({
      ...routes(WHOLE_UNIT),
      [`POST ${B}/orders`]: () => json(201, order(WHOLE_UNIT, { id: 'o9' })),
      [`POST ${B}/collections`]: () => apiError(400, 'COLLECTION_METHOD_UNKNOWN', 'method'),
    });
    renderInBusiness(<OrderForm slug="example-cement" businessId={BID} />, { me: managerP });
    await choose(/Customer/, /C-00001/);
    await choose(/Add a product/, /P-0001/);
    await userEvent.type(screen.getByLabelText('Quantity (Bag)'), '100');
    await userEvent.type(screen.getByLabelText('Unit price'), '565');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Take an advance now' }));
    await userEvent.type(screen.getByLabelText('Amount'), '20000');
    await userEvent.selectOptions(screen.getByLabelText('Method'), 'cash');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(nav.push).toHaveBeenCalledWith(
      expect.stringContaining('/b/example-cement/sales/o9?saved=created-no-advance&reason='),
    );
  });

  it('no advance section without collection.create', async () => {
    mockApi({ ...routes(WHOLE_UNIT) });
    renderInBusiness(<OrderForm slug="example-cement" businessId={BID} />, { me: salesmanP });
    await screen.findByRole('combobox', { name: /Customer/ });
    expect(screen.queryByRole('checkbox', { name: 'Take an advance now' })).not.toBeInTheDocument();
  });
});

describe('<OrderDetail>', () => {
  const detailRoutes = (o = order(WHOLE_UNIT)) => ({
    ...routes(WHOLE_UNIT),
    [`GET ${B}/orders/o1`]: () => json(200, o),
  });

  it('"Take a collection" sits beside Deliver, outside the menu, and goes to the collection form', async () => {
    mockApi(detailRoutes());
    renderInBusiness(<OrderDetail slug="example-cement" businessId={BID} id="o1" />, {
      me: managerP,
    });
    await screen.findByRole('heading', { name: 'Order ORD-0001' });
    const link = screen.getAllByRole('link', { name: 'Take a collection' })[0]!;
    const href = new URL(link.getAttribute('href')!, 'http://localhost');
    expect(href.pathname).toBe(`${B}/collections/new`);
    expect(href.searchParams.get('orderId')).toBe('o1');
    expect(href.searchParams.get('customerId')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Deliver' })).toBeInTheDocument();
  });

  it('no "Take a collection" button without collection.create', async () => {
    mockApi(detailRoutes());
    renderInBusiness(<OrderDetail slug="example-cement" businessId={BID} id="o1" />, {
      me: meWith(MANAGER_PERMISSIONS.filter((p) => p !== 'collection.create')),
    });
    await screen.findByRole('heading', { name: 'Order ORD-0001' });
    expect(screen.queryByRole('link', { name: 'Take a collection' })).not.toBeInTheDocument();
  });

  it('lines with delivered and left, the deliveries of the order, and the Deliver button', async () => {
    mockApi(detailRoutes());
    const { container } = renderInBusiness(
      <OrderDetail slug="example-cement" businessId={BID} id="o1" />,
      { me: managerP },
    );
    expect(await screen.findByRole('heading', { name: 'Order ORD-0001' })).toBeInTheDocument();
    const line = screen.getByRole('rowheader', { name: /Sample Product One/ }).closest('tr')!;
    expect(line).toHaveTextContent('100');
    expect(line).toHaveTextContent('40');
    expect(line).toHaveTextContent('60');
    expect(line).toHaveTextContent('৳565');
    expect(screen.getByRole('link', { name: 'DEL-0001' })).toHaveAttribute(
      'href',
      `${B}/deliveries/d1`,
    );
    expect(screen.getByRole('link', { name: 'Deliver' })).toHaveAttribute(
      'href',
      `${B}/deliveries/new?orderId=o1`,
    );
    // Due = the one active delivery's amount (৳22,600); no collections recorded against it.
    expect(screen.getByText('Due for this order').nextElementSibling).toHaveTextContent('৳22,600');
    await expectNoA11yViolations(container);
  });

  it('due for this order = delivered amount minus collections referencing it (not its own allocation)', async () => {
    mockApi({
      ...routes(WHOLE_UNIT),
      [`GET ${B}/orders/o1`]: () => json(200, order(WHOLE_UNIT)),
      [`GET ${B}/collections`]: () =>
        json(
          200,
          page([
            {
              id: 'co1',
              code: 'COL-0001',
              customer: customerRef,
              order: { id: 'o1', code: 'ORD-0001' },
              collectionDate: '2026-11-19',
              method: 'cash',
              amount: '10000.00',
              reference: null,
              note: null,
              status: 'active',
              version: 1,
              createdBy: { id: 'u1', name: 'Karim Mia' },
              createdAt: '2026-11-19T10:08:50.959Z',
              voidedAt: null,
              voidReason: null,
              voidedBy: null,
              updatedAt: '2026-11-19T10:08:50.959Z',
            },
            {
              id: 'co2',
              code: 'COL-0002',
              customer: customerRef,
              order: { id: 'o1', code: 'ORD-0001' },
              collectionDate: '2026-11-19',
              method: 'cash',
              amount: '9999.00',
              reference: null,
              note: null,
              status: 'void',
              version: 1,
              createdBy: { id: 'u1', name: 'Karim Mia' },
              createdAt: '2026-11-19T10:08:50.959Z',
              voidedAt: '2026-11-19T11:00:00.000Z',
              voidReason: 'Wrong amount',
              voidedBy: { id: 'u1', name: 'Karim Mia' },
              updatedAt: '2026-11-19T11:00:00.000Z',
            },
          ]),
        ),
    });
    renderInBusiness(<OrderDetail slug="example-cement" businessId={BID} id="o1" />, {
      me: managerP,
    });
    await screen.findByRole('heading', { name: 'Order ORD-0001' });
    // ৳22,600 delivered − ৳10,000 collected (the voided ৳9,999 collection does not count).
    expect(screen.getByText('Due for this order').nextElementSibling).toHaveTextContent('৳12,600');
  });

  it('no due row without collection.view', async () => {
    mockApi({
      ...routes(WHOLE_UNIT),
      [`GET ${B}/orders/o1`]: () => json(200, order(WHOLE_UNIT)),
    });
    renderInBusiness(<OrderDetail slug="example-cement" businessId={BID} id="o1" />, {
      me: meWith(['sale.view.all', 'customer.view']),
    });
    await screen.findByRole('heading', { name: 'Order ORD-0001' });
    expect(screen.queryByText('Due for this order')).not.toBeInTheDocument();
  });

  it('salesman: no price columns, no Deliver, delivery codes without links', async () => {
    mockApi({
      ...routes(WHOLE_UNIT),
      [`GET ${B}/orders/o1`]: () => json(200, order(WHOLE_UNIT, {}, false)),
    });
    const { container } = renderInBusiness(
      <OrderDetail slug="example-cement" businessId={BID} id="o1" />,
      { me: salesmanP },
    );
    await screen.findByRole('heading', { name: 'Order ORD-0001' });
    expect(screen.queryByRole('columnheader', { name: 'Unit price' })).not.toBeInTheDocument();
    expect(container).not.toHaveTextContent('৳');
    expect(screen.queryByRole('link', { name: 'Deliver' })).not.toBeInTheDocument();
    // The order's own deliveries are still visible as a summary (step-5b decision 9).
    expect(screen.getByText('DEL-0001')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'DEL-0001' })).not.toBeInTheDocument();
  });

  it('owner voids: a reason, the advance note, and DELIVERY_EXISTS read in Bengali', async () => {
    let fail = true;
    mockApi({
      ...detailRoutes(),
      [`POST ${B}/orders/o1/void`]: () =>
        fail ? apiError(409, 'DELIVERY_EXISTS') : json(200, order(WHOLE_UNIT)),
    });
    renderInBusiness(<OrderDetail slug="example-cement" businessId={BID} id="o1" />, {
      me: ownerP,
      locale: 'bn',
    });
    await clickMoreItem('বাতিল');
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/অগ্রিম হিসেবে জমা থাকে/)).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText('বদলের কারণ'), 'ভুল অর্ডার');
    await userEvent.click(within(dialog).getByRole('button', { name: 'অর্ডার বাতিল করুন' }));
    expect(
      await within(dialog).findByText('এই অর্ডারে এখনো সক্রিয় ডেলিভারি আছে; আগে সেগুলো বাতিল করুন।'),
    ).toBeInTheDocument();
    fail = false;
    await userEvent.click(within(dialog).getByRole('button', { name: 'অর্ডার বাতিল করুন' }));
    expect(await screen.findByText('অর্ডার বাতিল হয়েছে।')).toBeInTheDocument();
  });

  it('owner corrects: only the changed fields, with a reason; invalidates exactly nine keys', async () => {
    const { calls } = mockApi({
      ...detailRoutes(),
      [`PATCH ${B}/orders/o1`]: () => json(200, order(WHOLE_UNIT)),
    });
    const { invalidate } = renderInBusiness(
      <OrderDetail slug="example-cement" businessId={BID} id="o1" />,
      { me: ownerP },
    );
    await clickMoreItem('Correct');
    const dialog = screen.getByRole('dialog');
    const qty = within(dialog).getByLabelText('Quantity (Bag)');
    await userEvent.clear(qty);
    await userEvent.type(qty, '120');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save the correction' }));
    expect(await within(dialog).findByText('Write why (3–500 characters).')).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText('Reason for the change'), 'Shop asked');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save the correction' }));
    const patch = calls.find((c) => c.method === 'PATCH')!;
    expect(patch.body).toEqual({
      items: [{ id: 'oi1', quantity: '120' }],
      reason: 'Shop asked',
    });
    const keys = invalidate.mock.calls.map((c) => JSON.stringify(c[0]?.queryKey));
    expect(keys).toEqual([
      JSON.stringify(['dealership', BID, 'orders']),
      JSON.stringify(['dealership', BID, 'salesSummary']),
      JSON.stringify(['dealership', BID, 'deliveries']),
      JSON.stringify(['dealership', BID, 'customers']),
      JSON.stringify(['dealership', BID, 'collections']),
      JSON.stringify(['dealership', BID, 'ledger']),
      JSON.stringify(['dealership', BID, 'accountsSummary']),
      JSON.stringify(['dealership', BID, 'reportsSales']),
      JSON.stringify(['dealership', BID, 'fundPosition']),
    ]);
  });

  it('a manager who may only ask gets the request dialog, not Void or Correct', async () => {
    mockApi({
      ...detailRoutes(),
      [`POST ${B}/change-requests/preview`]: () =>
        json(200, { entityLabel: 'ORD-0001', impact: [] }),
    });
    renderInBusiness(<OrderDetail slug="example-cement" businessId={BID} id="o1" />, {
      me: managerP,
    });
    await screen.findByRole('button', { name: 'More' });
    await openMore();
    expect(screen.getByRole('button', { name: 'Request a correction' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Void' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Correct' })).not.toBeInTheDocument();
  });

  it('a void order offers nothing and shows who voided it', async () => {
    mockApi(
      detailRoutes(
        order(WHOLE_UNIT, {
          status: 'void',
          voidedAt: '2026-11-20T06:00:00.000Z',
          voidReason: 'Shop cancelled',
          voidedBy: { id: 'u1', name: 'Jesan Owner' },
        }),
      ),
    );
    renderInBusiness(<OrderDetail slug="example-cement" businessId={BID} id="o1" />, {
      me: ownerP,
    });
    expect(await screen.findByText('This record is void')).toBeInTheDocument();
    expect(screen.getByText(/Shop cancelled/)).toBeInTheDocument();
    expect(await openMore()).toBe(false);
    expect(screen.queryByRole('button', { name: 'Void' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Deliver' })).not.toBeInTheDocument();
  });
});
