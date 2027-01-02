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
import type { EarlyPurchases } from './early-server';
import { PurchaseDetail } from './purchase-detail';
import { PurchaseForm } from './purchase-form';
import { PurchasesList } from './purchases-list';
import type { Purchase, PurchaseSummary } from './types';

const nav = vi.hoisted(() => ({ search: '', replace: vi.fn(), push: vi.fn(), back: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: nav.replace,
    push: nav.push,
    back: nav.back,
    prefetch: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => '/b/example-cement/purchases',
  useSearchParams: () => new URLSearchParams(nav.search),
}));
beforeEach(() => {
  nav.search = '';
  nav.replace.mockReset();
  nav.push.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const BID = 'b1';
const B = '/b/example-cement';
const meWith = (permissions: string[]): Me => ({
  ...managerMe,
  businesses: [business({ permissions })],
});
const managerP = meWith([...MANAGER_PERMISSIONS, 'change.request', 'change.view.own']);
const ownerP = meWith(OWNER_PERMISSIONS);
const salesmanP = meWith([...SALESMAN_PERMISSIONS, 'purchase.view']);

const supplier = {
  id: 's1',
  code: 'S-001',
  nameEn: 'Example Supplier',
  nameBn: 'উদাহরণ সরবরাহকারী',
};
const summary = (o: Partial<PurchaseSummary> = {}, withCost = true): PurchaseSummary => {
  const s: PurchaseSummary = {
    id: 'pu1',
    code: 'PUR-0001',
    purchaseDate: '2026-11-18',
    supplier,
    paymentMethod: 'cash',
    paidAmount: '394100.00',
    itemCount: 2,
    totalQuantity: '700',
    totalAmount: '394100.00',
    status: 'active',
    supplierReference: 'CH-5521',
    createdBy: { id: 'u2', name: 'Rahim Uddin' },
    createdAt: '2026-11-18T11:11:13.040Z',
    ...o,
  };
  if (!withCost) {
    delete s.totalAmount;
    delete s.paidAmount;
  }
  return s;
};
const purchase = (o: Partial<Purchase> = {}, withCost = true): Purchase => {
  const p: Purchase = {
    ...summary({}, withCost),
    note: 'Truck 12',
    version: 1,
    items: [
      {
        id: 'it1',
        product: {
          id: 'p1',
          code: 'P-0001',
          nameEn: 'Sample OPC',
          nameBn: 'নমুনা ওপিসি',
          unitKey: 'bag',
        },
        quantity: '500',
        returnedQuantity: '0',
        unitPrice: '570.00',
        lineTotal: '285000.00',
      },
      {
        id: 'it2',
        product: {
          id: 'p3',
          code: 'P-0003',
          nameEn: 'Sample PCC',
          nameBn: 'নমুনা পিসিসি',
          unitKey: 'bag',
        },
        quantity: '200',
        returnedQuantity: '0',
        unitPrice: '545.50',
        lineTotal: '109100.00',
      },
    ],
    voidedAt: null,
    voidReason: null,
    voidedBy: null,
    updatedAt: '2026-11-18T11:11:13.040Z',
    ...o,
  };
  if (!withCost) {
    for (const i of p.items) {
      delete i.unitPrice;
      delete i.lineTotal;
    }
  }
  return p;
};
const page = <T,>(items: T[]) => ({ items, page: 1, pageSize: 10, total: items.length });
const product = (id: string, code: string, nameEn: string) => ({
  id,
  code,
  category: { id: 'c1', nameEn: 'OPC', nameBn: 'ওপিসি' },
  nameEn,
  nameBn: nameEn,
  unitKey: 'bag',
  isActive: true,
  createdAt: '2026-11-17T08:38:04.236Z',
  updatedAt: '2026-11-17T08:38:04.236Z',
});
/** `GET purchases/summary/windows`; without `product.cost.view` it carries no amount. */
const windows = (withCost = true) => {
  const of = (totalQuantity: string, totalAmount: string) =>
    withCost ? { totalQuantity, totalAmount } : { totalQuantity };
  return {
    today: of('60', '34260.00'),
    thisMonth: of('100', '67100.00'),
    thisFiscalYear: of('935', '539785.00'),
    total: of('2515', '1433985.00'),
  };
};
const baseRoutes = {
  [`GET ${B}/product-units`]: () =>
    json(200, {
      defaultUnitKey: 'bag',
      items: [{ key: 'bag', nameEn: 'Bag', nameBn: 'বস্তা', decimals: 0 }],
    }),
  [`GET ${B}/suppliers`]: () =>
    json(
      200,
      page([{ ...supplier, phone: null, address: null, isPrincipal: true, isActive: true }]),
    ),
  [`GET ${B}/products`]: () =>
    json(200, page([product('p1', 'P-0001', 'Sample OPC'), product('p3', 'P-0003', 'Sample PCC')])),
  [`GET ${B}/purchases/summary/windows`]: () => json(200, windows()),
  [`GET ${B}/supplier-payment-methods`]: () => json(200, { items: ['cash', 'bank'] }),
};

describe('<PurchasesList>', () => {
  it('manager: rows with total; filters from/to the URL; New purchase link', async () => {
    nav.search = 'from=2026-11-01&status=active&page=2';
    const { calls, container } = (() => {
      const api = mockApi({
        ...baseRoutes,
        [`GET ${B}/purchases`]: () => json(200, page([summary()])),
      });
      return {
        ...api,
        ...renderInBusiness(<PurchasesList slug="example-cement" businessId={BID} />, {
          me: managerP,
        }),
      };
    })();
    const row = (await screen.findByRole('rowheader', { name: 'PUR-0001' })).closest('tr')!;
    expect(row).toHaveTextContent('Example Supplier');
    expect(row).toHaveTextContent('700');
    expect(row).toHaveTextContent('৳3,94,100');
    expect(screen.getByRole('link', { name: 'New purchase' })).toHaveAttribute(
      'href',
      `${B}/purchases/new`,
    );
    expect(calls.find((c) => c.path === `${B}/purchases`)!.url).toBe(
      '/api/v1/b/example-cement/purchases?page=2&from=2026-11-01&status=active',
    );
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'void');
    expect(nav.replace).toHaveBeenLastCalledWith(
      '/b/example-cement/purchases?from=2026-11-01&status=void',
      { scroll: false },
    );
    await expectNoA11yViolations(container);
  });

  it('without product.cost.view: no total column or amount; no New purchase', async () => {
    mockApi({
      ...baseRoutes,
      [`GET ${B}/purchases`]: () => json(200, page([summary({}, false)])),
      [`GET ${B}/purchases/summary/windows`]: () => json(200, windows(false)),
    });
    const { container } = renderInBusiness(
      <PurchasesList slug="example-cement" businessId={BID} />,
      { me: salesmanP },
    );
    await screen.findByRole('rowheader', { name: 'PUR-0001' });
    expect(screen.queryByRole('columnheader', { name: 'Total' })).not.toBeInTheDocument();
    expect(container).not.toHaveTextContent('৳');
    expect(screen.queryByRole('link', { name: 'New purchase' })).not.toBeInTheDocument();
  });

  it('empty vs nothing matches (Bengali)', async () => {
    mockApi({ ...baseRoutes, [`GET ${B}/purchases`]: () => json(200, page([])) });
    const { unmount } = renderInBusiness(<PurchasesList slug="example-cement" businessId={BID} />, {
      me: managerP,
      locale: 'bn',
    });
    expect(await screen.findByText('এখনো কোনো কেনা নেই')).toBeInTheDocument();
    unmount();
    nav.search = 'status=void';
    renderInBusiness(<PurchasesList slug="example-cement" businessId={BID} />, {
      me: managerP,
      locale: 'bn',
    });
    expect(await screen.findByRole('button', { name: /ফিল্টার/ })).toBeInTheDocument();
  });

  it('product filter: pick from search → productId in the URL, chip with its name', async () => {
    mockApi({ ...baseRoutes, [`GET ${B}/purchases`]: () => json(200, page([summary()])) });
    renderInBusiness(<PurchasesList slug="example-cement" businessId={BID} />, { me: managerP });
    await userEvent.click(await screen.findByRole('button', { name: /^Product/ }));
    await choose(/Product/, /P-0003 Sample PCC/);
    expect(nav.replace).toHaveBeenLastCalledWith('/b/example-cement/purchases?productId=p3', {
      scroll: false,
    });
  });

  it('KPI cards: five figures from one request, beside the one for the list', async () => {
    const { calls } = mockApi({
      ...baseRoutes,
      [`GET ${B}/purchases`]: () => json(200, page([summary()])),
    });
    renderInBusiness(<PurchasesList slug="example-cement" businessId={BID} />, { me: managerP });
    await screen.findByRole('rowheader', { name: 'PUR-0001' });
    const tile = async (label: string) =>
      within((await screen.findByText(label, { selector: '.dash-tile *' })).closest('.dash-tile')!);
    expect((await tile('Total purchase amount')).getByText('৳14,33,985')).toBeInTheDocument();
    expect((await tile('Total quantity')).getByText('2,515')).toBeInTheDocument();
    expect((await tile('Total quantity')).getByText('This month: 100')).toBeInTheDocument();
    expect((await tile("Today's purchases")).getByText('৳34,260')).toBeInTheDocument();
    expect((await tile("This month's purchases")).getByText('৳67,100')).toBeInTheDocument();
    expect((await tile("This FY's purchases")).getByText('৳5,39,785')).toBeInTheDocument();
    // The suppliers fill the filter.
    expect(calls.map((c) => c.path).sort()).toEqual([
      `${B}/purchases`,
      `${B}/purchases/summary/windows`,
      `${B}/suppliers`,
    ]);
  });

  it('KPI cards: no amount without product.cost.view', async () => {
    mockApi({
      ...baseRoutes,
      [`GET ${B}/purchases`]: () => json(200, page([])),
      [`GET ${B}/purchases/summary/windows`]: () => json(200, windows(false)),
    });
    renderInBusiness(<PurchasesList slug="example-cement" businessId={BID} />, { me: salesmanP });
    for (const label of [
      'Total purchase amount',
      'Total quantity',
      "Today's purchases",
      "This month's purchases",
      "This FY's purchases",
    ]) {
      expect(await screen.findByText(label, { selector: '.dash-tile *' })).toBeInTheDocument();
    }
    expect(screen.getByText('2,515')).toBeInTheDocument();
    expect(screen.queryByText(/৳/)).not.toBeInTheDocument();
  });

  it('the list does not wait for the cards, and failed cards can be asked for again', async () => {
    let send: (r: Response) => void = () => {};
    mockApi({
      ...baseRoutes,
      [`GET ${B}/purchases`]: () => json(200, page([summary()])),
      [`GET ${B}/purchases/summary/windows`]: () => new Promise<Response>((r) => (send = r)),
    });
    renderInBusiness(<PurchasesList slug="example-cement" businessId={BID} />, { me: managerP });
    expect(await screen.findByRole('rowheader', { name: 'PUR-0001' })).toBeInTheDocument();
    // The cards stand there with their labels, and no figure yet.
    const card = screen.getByText('Total purchase amount').closest('.dash-tile')!;
    expect(card).not.toHaveTextContent('৳');
    expect(card.querySelector('.animate-pulse')).not.toBeNull();
    await act(async () => send(json(500, { statusCode: 500 })));
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    await act(async () => send(json(200, windows())));
    expect(await screen.findByText('৳14,33,985')).toBeInTheDocument();
  });

  describe('with what the server asked for while sending the page', () => {
    const sent = (early: Partial<EarlyPurchases> = {}): EarlyPurchases => ({
      summary: Promise.resolve(windows()),
      listQuery: { page: 1 },
      list: Promise.resolve(page([summary()])),
      ...early,
    });
    const open = async (early: EarlyPurchases) => {
      const api = mockApi({
        ...baseRoutes,
        [`GET ${B}/purchases`]: () => json(200, page([summary({ code: 'PUR-0002' })])),
      });
      const view = await act(async () =>
        renderInBusiness(<PurchasesList slug="example-cement" businessId={BID} early={early} />, {
          me: managerP,
        }),
      );
      const asked = () =>
        api.calls.map((c) => c.path).filter((path) => path.startsWith(`${B}/purchases`));
      return { ...view, asked };
    };

    it('shows the cards and the rows without the browser asking again', async () => {
      const { asked } = await open(sent());
      expect(await screen.findByRole('rowheader', { name: 'PUR-0001' })).toBeInTheDocument();
      expect(screen.getByText('৳14,33,985')).toBeInTheDocument();
      expect(asked()).toEqual([]);
    });

    it('waits with the labels and the filters in place, no figure', async () => {
      const waiting = new Promise<null>(() => {});
      await open(sent({ summary: waiting, list: waiting }));
      expect(screen.getByText('Total purchase amount')).toBeInTheDocument();
      expect(screen.getByLabelText('Supplier')).toBeEnabled();
      expect(screen.queryByText(/৳/)).not.toBeInTheDocument();
    });

    it('the browser asks itself when the server got no answer', async () => {
      const { asked } = await open(
        sent({ summary: Promise.resolve(null), list: Promise.resolve(null) }),
      );
      expect(await screen.findByRole('rowheader', { name: 'PUR-0002' })).toBeInTheDocument();
      expect(await screen.findByText('৳14,33,985')).toBeInTheDocument();
      expect(asked().sort()).toEqual([`${B}/purchases`, `${B}/purchases/summary/windows`]);
    });

    it('never shows the rows of other filters', async () => {
      nav.search = 'status=void';
      const { asked } = await open(sent());
      expect(await screen.findByRole('rowheader', { name: 'PUR-0002' })).toBeInTheDocument();
      expect(screen.queryByText('PUR-0001')).not.toBeInTheDocument();
      expect(asked()).toEqual([`${B}/purchases`]);
    });

    it('coming back to the page does not bring back its old answers', async () => {
      const early = sent();
      const first = await open(early);
      expect(await screen.findByRole('rowheader', { name: 'PUR-0001' })).toBeInTheDocument();
      first.unmount();
      await open(early);
      expect(await screen.findByRole('rowheader', { name: 'PUR-0002' })).toBeInTheDocument();
      expect(screen.queryByText('PUR-0001')).not.toBeInTheDocument();
    });
  });
});

describe('<PurchaseForm>', () => {
  async function addLine(name: RegExp) {
    await choose(/Add a product/, name);
  }

  it('shows the category of a product in the list and on its line', async () => {
    mockApi(baseRoutes);
    renderInBusiness(<PurchaseForm slug="example-cement" businessId={BID} />, { me: managerP });
    const picker = await screen.findByRole('combobox', { name: /Add a product/ });
    await userEvent.click(picker);
    expect(await screen.findByRole('option', { name: /P-0001 Sample OPC/ })).toHaveTextContent(
      product('p1', 'P-0001', 'Sample OPC').category.nameEn,
    );
    await userEvent.keyboard('{Escape}');
    await addLine(/P-0001 Sample OPC/);
    expect(screen.getByText(product('p1', 'P-0001', 'x').category.nameEn)).toBeInTheDocument();
  });

  it('offers every supplier in name order, not only the first ten', async () => {
    const many = Array.from({ length: 12 }, (_, i) => ({
      ...supplier,
      id: `s${i + 1}`,
      nameEn: `Supplier ${i + 1}`,
      isActive: true,
    }));
    const { calls } = mockApi({
      ...baseRoutes,
      [`GET ${B}/suppliers`]: ({ url }) => {
        const at = Number(new URL(url, 'http://x').searchParams.get('page'));
        const items = many.slice((at - 1) * 10, at * 10);
        return json(200, { items, page: at, pageSize: 10, total: many.length });
      },
    });
    renderInBusiness(<PurchaseForm slug="example-cement" businessId={BID} />, { me: managerP });
    const select = await screen.findByLabelText(/^Supplier \*/);
    await userEvent.selectOptions(select, 's12');
    expect(select).toHaveValue('s12');
    const asked = calls.filter((c) => c.path === `${B}/suppliers`);
    expect(asked).toHaveLength(2);
    expect(asked.every((c) => c.url.includes('sort=name'))).toBe(true);
  });

  it('lines, display totals (exact), nothing chosen by default; sends strings; one request with one key', async () => {
    let resolve: (r: Response) => void = () => {};
    const { calls } = mockApi({
      ...baseRoutes,
      [`POST ${B}/purchases`]: () => new Promise<Response>((r) => (resolve = r)),
    });
    renderInBusiness(<PurchaseForm slug="example-cement" businessId={BID} />, { me: managerP });
    const supplierSelect = await screen.findByLabelText(/^Supplier \*/);
    expect(supplierSelect).toHaveValue('');
    await userEvent.selectOptions(supplierSelect, 's1');
    await addLine(/P-0001 Sample OPC/);
    await addLine(/P-0003 Sample PCC/);
    // Already-added products cannot be added twice.
    await userEvent.click(screen.getByRole('combobox', { name: /Add a product/ }));
    expect(await screen.findByRole('option', { name: /P-0001 Sample OPC/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await userEvent.keyboard('{Escape}');
    const qty = screen.getAllByLabelText('Quantity (Bag)');
    const price = screen.getAllByLabelText('Unit price');
    await userEvent.type(qty[0]!, '৫০০');
    await userEvent.type(price[0]!, '570');
    await userEvent.type(qty[1]!, '200');
    await userEvent.type(price[1]!, '545');
    expect(screen.getByText('৳2,85,000')).toBeInTheDocument();
    expect(screen.getByText('৳3,94,000')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Paper number'), 'CH-1');
    await userEvent.selectOptions(screen.getByLabelText('Payment method'), 'cash');
    await userEvent.dblClick(screen.getByRole('button', { name: 'Save purchase' }));
    const posts = calls.filter((c) => c.method === 'POST');
    expect(posts).toHaveLength(1);
    expect(posts[0]!.body).toEqual({
      purchaseDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      supplierId: 's1',
      supplierReference: 'CH-1',
      paymentMethod: 'cash',
      items: [
        { productId: 'p1', quantity: '500', unitPrice: '570' },
        { productId: 'p3', quantity: '200', unitPrice: '545' },
      ],
    });
    expect(posts[0]!.headers.get('Idempotency-Key')).toMatch(/^[\w-]{8,64}$/);
    await act(async () => resolve(json(201, purchase({ id: 'pu9' }))));
    expect(nav.push).toHaveBeenCalledWith('/b/example-cement/purchases/pu9?saved=created');
  });

  it('validates lines; bags are whole numbers; failure keeps everything and reuses the key', async () => {
    let fail = true;
    const { calls } = mockApi({
      ...baseRoutes,
      [`POST ${B}/purchases`]: () =>
        fail
          ? apiError(400, 'VALIDATION_FAILED', undefined, [
              { field: 'items.0.quantity', code: 'QUANTITY_INVALID' },
            ])
          : json(201, purchase({ id: 'pu9' })),
    });
    renderInBusiness(<PurchaseForm slug="example-cement" businessId={BID} />, { me: managerP });
    await userEvent.click(await screen.findByRole('button', { name: 'Save purchase' }));
    expect(screen.getByText('Add at least one product.')).toBeInTheDocument();
    await addLine(/P-0001 Sample OPC/);
    await userEvent.selectOptions(screen.getByLabelText(/^Supplier \*/), 's1');
    await userEvent.selectOptions(screen.getByLabelText('Payment method'), 'cash');
    await userEvent.type(screen.getByLabelText('Quantity (Bag)'), '12.5');
    await userEvent.type(screen.getByLabelText('Unit price'), '12.345');
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(screen.getByLabelText('Quantity (Bag)')).toHaveAccessibleDescription(
      'Enter a quantity above zero that fits the unit’s rule.',
    );
    expect(screen.getByLabelText('Unit price')).toHaveAccessibleDescription(
      'Enter the price in whole Taka, like 570 (no paisa).',
    );
    expect(calls.some((c) => c.method === 'POST')).toBe(false);

    await userEvent.clear(screen.getByLabelText('Quantity (Bag)'));
    await userEvent.type(screen.getByLabelText('Quantity (Bag)'), '10');
    await userEvent.clear(screen.getByLabelText('Unit price'));
    await userEvent.type(screen.getByLabelText('Unit price'), '570');
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(
      await screen.findByText('Enter a quantity above zero that fits the unit’s rule.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Quantity (Bag)')).toHaveValue('10');
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    await vi.waitFor(() => expect(nav.push).toHaveBeenCalled());
    const keys = calls
      .filter((c) => c.method === 'POST')
      .map((c) => c.headers.get('Idempotency-Key'));
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe(keys[1]);
  });

  it('SUPPLIER_DUE_TOO_LARGE: shows the limit and both dues, or the plain message without them', async () => {
    let details: object | undefined = {
      creditLimit: '500000.00',
      currentBalance: '450000.00',
      balanceAfter: '507000.00',
    };
    const { calls } = mockApi({
      ...baseRoutes,
      [`POST ${B}/purchases`]: () =>
        json(409, {
          statusCode: 409,
          message: 'x',
          code: 'SUPPLIER_DUE_TOO_LARGE',
          ...(details ? { details } : {}),
        }),
    });
    renderInBusiness(<PurchaseForm slug="example-cement" businessId={BID} />, { me: managerP });
    await userEvent.click(await screen.findByRole('radio', { name: 'Full credit' }));
    await addLine(/P-0001 Sample OPC/);
    await userEvent.selectOptions(screen.getByLabelText(/^Supplier \*/), 's1');
    await userEvent.type(screen.getByLabelText('Quantity (Bag)'), '100');
    await userEvent.type(screen.getByLabelText('Unit price'), '570');
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(
      await screen.findByText(
        /credit limit is ৳5,00,000 and ৳4,50,000 is already due; this purchase would make it ৳5,07,000/,
      ),
    ).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'POST')!.body).toMatchObject({ paidAmount: '0' });
    expect(screen.getByLabelText('Quantity (Bag)')).toHaveValue('100');

    details = undefined;
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(
      await screen.findByText(/^This purchase would pass the supplier’s credit limit/),
    ).toBeInTheDocument();
  });

  it('remove a line by keyboard; Bengali labels; a11y', async () => {
    mockApi(baseRoutes);
    const { container } = renderInBusiness(
      <PurchaseForm slug="example-cement" businessId={BID} />,
      {
        me: managerP,
        locale: 'bn',
      },
    );
    await userEvent.click(await screen.findByRole('combobox', { name: /পণ্য যোগ করুন/ }));
    await userEvent.click(await screen.findByRole('option', { name: /P-0001 Sample OPC/ }));
    const remove = screen.getByRole('button', { name: 'Sample OPC বাদ দিন' });
    remove.focus();
    await userEvent.keyboard('{Enter}');
    expect(screen.queryByRole('button', { name: 'Sample OPC বাদ দিন' })).not.toBeInTheDocument();
    await expectNoA11yViolations(container);
  });
});

describe('<PurchaseDetail>', () => {
  it('manager: lines with prices and totals; created notice', async () => {
    nav.search = 'saved=created';
    mockApi({ ...baseRoutes, [`GET ${B}/purchases/pu1`]: () => json(200, purchase()) });
    renderInBusiness(<PurchaseDetail slug="example-cement" businessId={BID} id="pu1" />, {
      me: managerP,
    });
    expect(await screen.findByRole('heading', { name: 'Purchase PUR-0001' })).toBeInTheDocument();
    expect(screen.getByText('Purchase saved.')).toBeInTheDocument();
    const line = screen.getByRole('rowheader', { name: /Sample OPC/ }).closest('tr')!;
    expect(line).toHaveTextContent('৳570');
    expect(line).toHaveTextContent('৳2,85,000');
    expect(screen.getByRole('link', { name: 'Stock history of Sample OPC' })).toHaveAttribute(
      'href',
      `${B}/stock/p1`,
    );
  });

  it('without product.cost.view: no price columns, no amounts at all', async () => {
    mockApi({ ...baseRoutes, [`GET ${B}/purchases/pu1`]: () => json(200, purchase({}, false)) });
    const { container } = renderInBusiness(
      <PurchaseDetail slug="example-cement" businessId={BID} id="pu1" />,
      { me: salesmanP },
    );
    await screen.findByRole('heading', { name: 'Purchase PUR-0001' });
    expect(screen.queryByRole('columnheader', { name: 'Unit price' })).not.toBeInTheDocument();
    expect(container).not.toHaveTextContent('৳');
  });

  it('void purchase shows who, when and why', async () => {
    mockApi({
      ...baseRoutes,
      [`GET ${B}/purchases/pu1`]: () =>
        json(
          200,
          purchase({
            status: 'void',
            voidedAt: '2026-11-19T05:00:00.000Z',
            voidReason: 'Entered twice',
            voidedBy: { id: 'u1', name: 'Jesan Owner' },
          }),
        ),
    });
    renderInBusiness(<PurchaseDetail slug="example-cement" businessId={BID} id="pu1" />, {
      me: ownerP,
    });
    expect(await screen.findByText('This purchase is void')).toBeInTheDocument();
    expect(screen.getByText('Entered twice')).toBeInTheDocument();
  });
});

describe('void and correct (direct or by request)', () => {
  const detail = (p: Purchase = purchase()) => ({
    ...baseRoutes,
    [`GET ${B}/purchases/pu1`]: () => json(200, p),
    [`GET ${B}/supplier-payment-methods`]: () => json(200, { items: ['cash', 'bkash'] }),
  });
  const render = (me: Me) =>
    renderInBusiness(<PurchaseDetail slug="example-cement" businessId={BID} id="pu1" />, { me });

  it('owner voids with a required reason; STOCK_INSUFFICIENT says how much there is', async () => {
    let first = true;
    const { calls } = mockApi({
      ...detail(),
      [`POST ${B}/purchases/pu1/void`]: () =>
        first
          ? ((first = false),
            json(409, {
              statusCode: 409,
              message: 'x',
              code: 'STOCK_INSUFFICIENT',
              details: { productId: 'p1', available: '42', required: '500' },
            }))
          : json(200, purchase({ status: 'void' })),
    });
    const { invalidate } = render(ownerP);
    await clickMoreItem('Void purchase');
    const dialog = screen.getByRole('dialog', { name: 'Void PUR-0001?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Void' }));
    expect(calls.some((c) => c.path.endsWith('/void'))).toBe(false);
    await userEvent.type(within(dialog).getByLabelText('Reason for the change'), 'Entered twice');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Void' }));
    expect(
      await within(dialog).findByText('Not enough stock: only 42 available.'),
    ).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Void' }));
    expect(await screen.findByText('Purchase voided.')).toBeInTheDocument();
    expect(calls.filter((c) => c.path.endsWith('/void')).at(-1)!.body).toEqual({
      reason: 'Entered twice',
    });
    const keys = invalidate.mock.calls.map(([f]) => JSON.stringify(f?.queryKey));
    expect(keys).toEqual(
      expect.arrayContaining([
        JSON.stringify(['dealership', BID, 'purchases']),
        JSON.stringify(['dealership', BID, 'stock']),
        JSON.stringify(['dealership', BID, 'products']),
      ]),
    );
  });

  it('owner corrects bags: only changed lines + a required reason; no request button', async () => {
    const { calls } = mockApi({
      ...detail(),
      [`PATCH ${B}/purchases/pu1`]: () => json(200, purchase()),
    });
    render(ownerP);
    await screen.findByRole('heading', { name: 'Purchase PUR-0001' });
    await openMore();
    expect(screen.queryByRole('button', { name: 'Request a correction' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Correct' }));
    const dialog = screen.getByRole('dialog', { name: 'Correct PUR-0001' });
    const qty = within(dialog).getAllByLabelText('Quantity')[0]!;
    await userEvent.clear(qty);
    await userEvent.type(qty, '490');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save correction' }));
    expect(within(dialog).getByLabelText('Reason for the change')).toHaveAccessibleDescription(
      /A reason is required when the date, quantities, prices or payment change/,
    );
    await userEvent.type(
      within(dialog).getByLabelText('Reason for the change'),
      'Challan says 490',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save correction' }));
    expect(await screen.findByText('Purchase corrected.')).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'PATCH')!.body).toEqual({
      items: [{ id: 'it1', quantity: '490' }],
      reason: 'Challan says 490',
    });
  });

  it('owner switches a cash purchase to credit: sends paidAmount "0", no method to pick', async () => {
    const { calls } = mockApi({
      ...detail(),
      [`PATCH ${B}/purchases/pu1`]: () => json(200, purchase()),
    });
    render(ownerP);
    await screen.findByRole('heading', { name: 'Purchase PUR-0001' });
    await userEvent.click(screen.getByRole('button', { name: 'Correct' }));
    const dialog = screen.getByRole('dialog', { name: 'Correct PUR-0001' });
    await userEvent.click(within(dialog).getByRole('radio', { name: 'Full credit' }));
    // Nothing is paid now, so there is no method to choose.
    expect(within(dialog).queryByLabelText('Payment method')).not.toBeInTheDocument();
    await userEvent.type(
      within(dialog).getByLabelText('Reason for the change'),
      'Supplier agreed on credit',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save correction' }));
    expect(await screen.findByText('Purchase corrected.')).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'PATCH')!.body).toEqual({
      paidAmount: '0',
      reason: 'Supplier agreed on credit',
    });
  });

  it('owner changes only the method of a fully-paid purchase', async () => {
    const { calls } = mockApi({
      ...detail(),
      [`PATCH ${B}/purchases/pu1`]: () => json(200, purchase()),
    });
    render(ownerP);
    await screen.findByRole('heading', { name: 'Purchase PUR-0001' });
    await userEvent.click(screen.getByRole('button', { name: 'Correct' }));
    const dialog = screen.getByRole('dialog', { name: 'Correct PUR-0001' });
    // Still "Full cash", but paid by bKash instead of cash — the method shows for full too.
    expect(within(dialog).getByRole('radio', { name: 'Full cash' })).toBeChecked();
    await userEvent.selectOptions(within(dialog).getByLabelText('Payment method'), 'bKash');
    await userEvent.type(
      within(dialog).getByLabelText('Reason for the change'),
      'Was actually paid by bKash',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save correction' }));
    expect(await screen.findByText('Purchase corrected.')).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'PATCH')!.body).toEqual({
      paymentMethod: 'bkash',
      reason: 'Was actually paid by bKash',
    });
  });

  it('owner records a partial payment: validates against the total, keeps lines untouched', async () => {
    const { calls } = mockApi({
      ...detail(),
      [`PATCH ${B}/purchases/pu1`]: () => json(200, purchase()),
    });
    render(ownerP);
    await screen.findByRole('heading', { name: 'Purchase PUR-0001' });
    await userEvent.click(screen.getByRole('button', { name: 'Correct' }));
    const dialog = screen.getByRole('dialog', { name: 'Correct PUR-0001' });
    await userEvent.click(within(dialog).getByRole('radio', { name: 'Part cash, part credit' }));
    const paid = within(dialog).getByLabelText('Paid now');
    await userEvent.type(paid, '500000');
    await userEvent.type(
      within(dialog).getByLabelText('Reason for the change'),
      'Paid more than the total by mistake',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save correction' }));
    expect(paid).toHaveAccessibleDescription(
      'Enter a whole Taka amount above zero and below the total.',
    );
    expect(calls.some((c) => c.method === 'PATCH')).toBe(false);
    await userEvent.clear(paid);
    await userEvent.type(paid, '200000');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save correction' }));
    expect(await screen.findByText('Purchase corrected.')).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'PATCH')!.body).toEqual({
      paidAmount: '200000',
      reason: 'Paid more than the total by mistake',
    });
  });

  it('a correction past the supplier’s credit limit says the numbers and stays open', async () => {
    mockApi({
      ...detail(),
      [`PATCH ${B}/purchases/pu1`]: () =>
        json(409, {
          statusCode: 409,
          message: 'x',
          code: 'SUPPLIER_DUE_TOO_LARGE',
          details: {
            creditLimit: '100000.00',
            currentBalance: '0.00',
            balanceAfter: '285000.00',
          },
        }),
    });
    render(ownerP);
    await clickMoreItem('Correct');
    const dialog = screen.getByRole('dialog', { name: 'Correct PUR-0001' });
    await userEvent.click(within(dialog).getByRole('radio', { name: 'Full credit' }));
    await userEvent.type(within(dialog).getByLabelText('Reason for the change'), 'Not paid yet');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save correction' }));
    expect(await within(dialog).findByText(/credit limit is ৳1,00,000/)).toBeInTheDocument();
  });

  it('manager without purchase.edit: may request the amount paid and the payment method', async () => {
    mockApi({
      ...detail(),
      [`POST ${B}/change-requests/preview`]: () => json(200, { entityLabel: 'x', impact: [] }),
      [`POST ${B}/change-requests`]: () => json(201, { id: 'cr1' }),
    });
    render(managerP);
    await clickMoreItem('Request a correction');
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByLabelText(/Change Amount paid/)).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Change Payment method/)).toBeInTheDocument();
  });

  it('manager: corrects note directly (no reason); asks to void through the request dialog', async () => {
    const { calls } = mockApi({
      ...detail(),
      [`PATCH ${B}/purchases/pu1`]: () => json(200, purchase()),
      [`POST ${B}/change-requests/preview`]: () =>
        json(200, {
          entityLabel: 'PUR-0001',
          impact: [
            {
              key: 'stock.p1',
              label: 'Stock P-0001',
              before: '500',
              after: '0',
              delta: '-500',
              unit: 'bag',
            },
          ],
        }),
      [`POST ${B}/change-requests`]: () => json(201, { id: 'cr1' }),
    });
    render(managerP);
    await screen.findByRole('heading', { name: 'Purchase PUR-0001' });
    await openMore();
    expect(screen.queryByRole('button', { name: 'Void purchase' })).not.toBeInTheDocument();
    // Direct: only the note and paper number (purchase.create).
    await userEvent.click(screen.getByRole('button', { name: 'Correct' }));
    let dialog = screen.getByRole('dialog', { name: 'Correct PUR-0001' });
    expect(within(dialog).queryByLabelText('Quantity')).not.toBeInTheDocument();
    await userEvent.clear(within(dialog).getByLabelText('Note'));
    await userEvent.type(within(dialog).getByLabelText('Note'), 'Truck 13');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save correction' }));
    expect(await screen.findByText('Purchase corrected.')).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'PATCH')!.body).toEqual({ note: 'Truck 13' });

    // Request: void.
    await clickMoreItem('Request a correction');
    dialog = screen.getByRole('dialog', { name: 'Request a correction: PUR-0001' });
    expect(within(dialog).getByLabelText(/Change Quantity · P-0001/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByLabelText('Void this record'));
    await userEvent.type(within(dialog).getByLabelText('Reason for the request'), 'Entered twice');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Review' }));
    expect(await within(dialog).findByText('Effect if approved')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Send request' }));
    expect(
      await screen.findByText('Request sent. It takes effect when the owner approves it.'),
    ).toBeInTheDocument();
    const sent = calls.find((c) => c.path === `${B}/change-requests`)!;
    expect(sent.body).toEqual({
      entityType: 'purchase',
      entityId: 'pu1',
      kind: 'void',
      reason: 'Entered twice',
    });
  });

  it('manager asks to change bags: items.<id>.quantity as a string', async () => {
    const { calls } = mockApi({
      ...detail(),
      [`POST ${B}/change-requests/preview`]: () => json(200, { entityLabel: 'x', impact: [] }),
      [`POST ${B}/change-requests`]: () => json(201, { id: 'cr1' }),
    });
    render(managerP);
    await clickMoreItem('Request a correction');
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByLabelText(/Change Quantity · P-0001/));
    const input = within(dialog).getByLabelText(/New Quantity · P-0001/);
    await userEvent.clear(input);
    await userEvent.type(input, '12.5');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Review' }));
    expect(input).toHaveAccessibleDescription(/fits the unit’s rule/);
    await userEvent.clear(input);
    await userEvent.type(input, '490');
    await userEvent.type(within(dialog).getByLabelText('Reason for the request'), 'Challan');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Review' }));
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Send request' }));
    await vi.waitFor(() =>
      expect(calls.find((c) => c.path === `${B}/change-requests`)!.body).toMatchObject({
        kind: 'edit',
        proposedChange: { 'items.it1.quantity': '490' },
      }),
    );
  });

  it('salesman (view only) and void purchases: no actions at all', async () => {
    mockApi(detail(purchase({}, false)));
    const { unmount } = render(salesmanP);
    await screen.findByRole('heading', { name: 'Purchase PUR-0001' });
    expect(await openMore()).toBe(false);
    expect(screen.queryByRole('button', { name: /Void|Correct|Request/ })).not.toBeInTheDocument();
    unmount();
    mockApi(detail(purchase({ status: 'void' })));
    render(ownerP);
    await screen.findByText('This purchase is void');
    expect(await openMore()).toBe(false);
    expect(screen.queryByRole('button', { name: /Void purchase|Correct/ })).not.toBeInTheDocument();
  });
});
