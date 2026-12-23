import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@/core/auth/types';
import { MANAGER_PERMISSIONS, business, managerMe } from '../../../../test/fixtures/me';
import { json, mockApi, renderInBusiness } from '../../../../test/settings-utils';
import { expectNoA11yViolations } from '../../../../test/utils';
import {
  B,
  BID,
  WHOLE_UNIT,
  collection,
  customerRecord,
  delivery,
  page,
  unitsRoute,
} from './fixtures';
import { CollectionReceipt } from './print/collection-receipt';
import { DeliveryInvoice } from './print/delivery-invoice';
import type { Collection, Delivery } from './types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/b/example-cement/deliveries/d1/invoice',
  useSearchParams: () => new URLSearchParams(),
}));

const printMock = vi.fn();
beforeEach(() => {
  printMock.mockReset();
  vi.stubGlobal('print', printMock);
});
afterEach(() => vi.unstubAllGlobals());

const meWith = (permissions: string[]): Me => ({
  ...managerMe,
  businesses: [business({ permissions })],
});
/** A manager sees prices, the payments and the due; the trimmed roles below drop one each. */
const manager = meWith(MANAGER_PERMISSIONS);
const without = (...dropped: string[]) =>
  meWith(MANAGER_PERMISSIONS.filter((p) => !dropped.includes(p)));

const invoiceRoutes = ({
  d = delivery(WHOLE_UNIT),
  customer = customerRecord(),
  collections = [collection()],
  total,
}: {
  d?: Delivery;
  customer?: Record<string, unknown>;
  collections?: Collection[];
  total?: number;
} = {}) => ({
  [`GET ${B}/product-units`]: unitsRoute(WHOLE_UNIT),
  [`GET ${B}/deliveries/d1`]: () => json(200, d),
  [`GET ${B}/customers/cu1`]: () => json(200, customer),
  [`GET ${B}/collections`]: () => json(200, page(collections, total ?? collections.length)),
});

const renderInvoice = (me: Me = manager) =>
  renderInBusiness(<DeliveryInvoice slug="example-cement" businessId={BID} id="d1" />, { me });

describe('<DeliveryInvoice>', () => {
  it('prints the delivery, the customer, the issuer and the payments on one sheet', async () => {
    mockApi(invoiceRoutes());
    const { container } = renderInvoice();

    expect(await screen.findByRole('heading', { name: 'Invoice' })).toBeInTheDocument();
    expect(screen.getByText('DEL-0001')).toBeInTheDocument();
    // The printed head names the business once (it has set no letterhead, so its own name).
    expect(screen.getByText('Example Cement')).toBeInTheDocument();
    expect(screen.queryByText('From')).not.toBeInTheDocument();
    // Bill to: name and code from the delivery, phone and area from the customer record.
    expect(screen.getByText('Sample Store One')).toBeInTheDocument();
    expect(screen.getByText('C-00001')).toBeInTheDocument();
    expect(screen.getByText('+8801000000001')).toBeInTheDocument();
    expect(screen.getByText('Sample Bazar')).toBeInTheDocument();
    // The order it came from, and the line.
    expect(screen.getByText('ORD-0001')).toBeInTheDocument();
    expect(screen.getByText('Sample Product One')).toBeInTheDocument();
    expect(screen.getByText('40 Bag')).toBeInTheDocument();
    expect(screen.getByText('৳565')).toBeInTheDocument();
    // The line total and the sub total bar both carry the delivery's amount.
    expect(screen.getByText('Sub total')).toBeInTheDocument();
    expect(screen.getAllByText('৳22,600')).toHaveLength(2);
    // Payment Information: the money taken against this order, however it came in.
    const payments = screen.getByRole('region', { name: 'Payment Information' });
    expect(within(payments).getByText('bKash')).toBeInTheDocument();
    expect(within(payments).getByText('TRX8XK2QW')).toBeInTheDocument();
    expect(within(payments).getByText('৳20,000')).toBeInTheDocument();
    expect(screen.getByText('Thank You!')).toBeInTheDocument();

    await expectNoA11yViolations(container);
  });

  it('the Print button asks the browser to print', async () => {
    mockApi(invoiceRoutes());
    renderInvoice();
    await screen.findByRole('heading', { name: 'Invoice' });
    await userEvent.click(screen.getByRole('button', { name: 'Print' }));
    expect(printMock).toHaveBeenCalledTimes(1);
  });

  it('leaves out the price columns when the API sent no prices', async () => {
    const noPrices = delivery(WHOLE_UNIT);
    for (const item of noPrices.items) {
      delete item.unitPrice;
      delete item.lineTotal;
    }
    delete noPrices.totalAmount;
    mockApi(invoiceRoutes({ d: noPrices }));
    renderInvoice(without('product.cost.view'));

    await screen.findByRole('heading', { name: 'Invoice' });
    expect(screen.queryByText('Unit price')).not.toBeInTheDocument();
    expect(screen.queryByText('Sub total')).not.toBeInTheDocument();
    // The quantity still prints.
    expect(screen.getByText('Total quantity: 40')).toBeInTheDocument();
  });

  it('has no payment section, and asks for no payments, without collection.view', async () => {
    const { calls } = mockApi(invoiceRoutes());
    renderInvoice(without('collection.view'));

    await screen.findByRole('heading', { name: 'Invoice' });
    expect(screen.queryByText('Payment Information')).not.toBeInTheDocument();
    expect(calls.some((c) => c.path === `${B}/collections`)).toBe(false);
  });

  it('says so when no money has come in against the order', async () => {
    mockApi(invoiceRoutes({ collections: [] }));
    renderInvoice();
    expect(
      await screen.findByText('No payment has been received against this order yet.'),
    ).toBeInTheDocument();
  });

  it('counts the payments that did not fit on the page', async () => {
    mockApi(invoiceRoutes({ total: 13 }));
    renderInvoice();
    expect(await screen.findByText('And 12 more payments on this order.')).toBeInTheDocument();
  });

  it('prints the due only when the API sends a balance', async () => {
    mockApi(invoiceRoutes());
    const { unmount } = renderInvoice();
    expect(await screen.findByText(/Current due/)).toBeInTheDocument();
    unmount();

    const noDue: Record<string, unknown> = { ...customerRecord() };
    delete noDue.currentBalance;
    mockApi(invoiceRoutes({ customer: noDue }));
    renderInvoice(without('customer.due.view'));
    await screen.findByRole('heading', { name: 'Invoice' });
    expect(screen.queryByText(/Current due/)).not.toBeInTheDocument();
  });

  it('shows an advance instead of a due when the balance is negative', async () => {
    mockApi(invoiceRoutes({ customer: customerRecord({ currentBalance: '-5000.00' }) }));
    renderInvoice();
    await screen.findByText(/Current due/);
    expect(screen.getByText('৳5,000')).toBeInTheDocument();
    expect(screen.getByText('(Advance)')).toBeInTheDocument();
  });

  it('stamps a void delivery and gives the reason', async () => {
    mockApi(
      invoiceRoutes({
        d: delivery(WHOLE_UNIT, {
          status: 'void',
          voidReason: 'Truck returned',
          voidedAt: '2026-11-20T04:00:00.000Z',
          voidedBy: { id: 'u2', name: 'Rahim Uddin' },
        }),
      }),
    );
    renderInvoice();
    expect(await screen.findByText('VOID')).toBeInTheDocument();
    expect(screen.getByText(/This delivery is void\./)).toBeInTheDocument();
    expect(screen.getByText(/Truck returned/)).toBeInTheDocument();
  });
});

const receiptRoutes = (c: Collection = collection(), customer = customerRecord()) => ({
  [`GET ${B}/collections/col1`]: () => json(200, c),
  [`GET ${B}/customers/cu1`]: () => json(200, customer),
});

const renderReceipt = (c?: Collection, me: Me = manager) => {
  mockApi(receiptRoutes(c));
  return renderInBusiness(<CollectionReceipt slug="example-cement" businessId={BID} id="col1" />, {
    me,
  });
};

describe('<CollectionReceipt>', () => {
  it('prints who paid, how much and how, with the signature lines', async () => {
    const { container } = renderReceipt();

    expect(await screen.findByRole('heading', { name: 'Money receipt' })).toBeInTheDocument();
    expect(screen.getByText('COL-0001')).toBeInTheDocument();
    expect(screen.getByText('Example Cement')).toBeInTheDocument();
    expect(screen.getByText('Sample Store One')).toBeInTheDocument();
    expect(screen.getByText('ORD-0001')).toBeInTheDocument();
    expect(screen.getByText('Amount received')).toBeInTheDocument();
    expect(screen.getByText('৳20,000')).toBeInTheDocument();
    expect(screen.getByText('Customer’s signature')).toBeInTheDocument();
    expect(screen.getByText('Received by')).toBeInTheDocument();

    await expectNoA11yViolations(container);
  });

  it('names the reference the way the payment method does', async () => {
    const { unmount } = renderReceipt();
    expect(await screen.findByText('TxnID:')).toBeInTheDocument();
    unmount();

    renderReceipt(collection({ method: 'cheque', reference: '4410022' }));
    expect(await screen.findByText('Cheque no.:')).toBeInTheDocument();
    unmount();
  });

  it('leaves the reference out of a cash payment that has none', async () => {
    renderReceipt(collection({ method: 'cash', reference: null }));
    await screen.findByRole('heading', { name: 'Money receipt' });
    expect(screen.getByText('Cash')).toBeInTheDocument();
    expect(screen.queryByText('Reference:')).not.toBeInTheDocument();
  });

  it('stamps a void payment', async () => {
    renderReceipt(
      collection({
        status: 'void',
        voidReason: 'Cheque bounced',
        voidedAt: '2026-11-21T04:00:00.000Z',
      }),
    );
    expect(await screen.findByText('VOID')).toBeInTheDocument();
    expect(screen.getByText(/This payment is void\./)).toBeInTheDocument();
  });
});
