import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@/core/auth/types';
import { OWNER_PERMISSIONS, business, managerMe } from '../../../../test/fixtures/me';
import { json, mockApi, renderInBusiness } from '../../../../test/settings-utils';
import { expectNoA11yViolations } from '../../../../test/utils';
import { B, BID } from '../reports/fixtures';
import { BalanceSheetPrint } from './balance-sheet-print';
import type { BalanceLines, BalanceSnapshot } from './types';

const nav = vi.hoisted(() => ({ search: '' }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/b/example-cement/balance-sheet/print',
  useSearchParams: () => new URLSearchParams(nav.search),
  useRouter: () => ({ replace: vi.fn() }),
}));
beforeEach(() => {
  nav.search = 'date=2026-10-15';
});
afterEach(() => vi.unstubAllGlobals());

const owner: Me = { ...managerMe, businesses: [business({ permissions: OWNER_PERMISSIONS })] };

const lines = (cash: string, total: string): BalanceLines => ({
  assets: {
    cash,
    bankMobile: '0.00',
    stock: '0.00',
    customerReceivable: '0.00',
    supplierAdvance: '0.00',
    interBusinessReceivable: '0.00',
    total,
  },
  liabilities: {
    supplierPayable: '0.00',
    customerAdvance: '0.00',
    interBusinessPayable: '0.00',
    bankLoan: '0.00',
    total: '0.00',
  },
  equity: { capital: '0.00', retained: total, total },
  liabilitiesAndEquity: total,
});
const snapshot = (date: string, cash: string, check = {}): BalanceSnapshot => ({
  date,
  ...lines(cash, cash),
  check: { expectedRetained: cash, difference: '0.00', balanced: true, ...check },
  costComplete: true,
});

const collection = {
  id: 'r1',
  date: '2026-10-12',
  type: 'collection',
  party: 'Sample Store One',
  reference: 'COL-0007',
  amount: '45000.00',
};
const tooLarge = () =>
  json(400, {
    statusCode: 400,
    code: 'REPORT_TOO_LARGE',
    message: 'Too many rows',
    details: { limit: 2000, total: 2400 },
  });

function api(check = {}, salesTooLarge = false) {
  return mockApi({
    [`GET ${B}/balance-sheet`]: (call) =>
      json(200, {
        current: snapshot('2026-10-31', '70000.00', check),
        ...(call.url.includes('compareDate')
          ? {
              previous: snapshot('2026-09-30', '90000.00'),
              change: lines('-20000.00', '-20000.00'),
            }
          : { previous: null, change: null }),
      }),
    [`GET ${B}/balance-sheet/transactions`]: (call) => {
      const all = call.url.includes('all=true');
      if (salesTooLarge && call.url.includes('list=sales')) {
        return all
          ? tooLarge()
          : json(200, { items: [], page: 1, pageSize: 10, total: 2400, totalAmount: '900.00' });
      }
      const items = call.url.includes('list=in') ? [collection] : [];
      const totalAmount = items.length ? '45000.00' : '0.00';
      return json(200, { items, page: 1, pageSize: 2000, total: items.length, totalAmount });
    },
  });
}

describe('<BalanceSheetPrint>', () => {
  it('prints both sides of the month in the URL on the report sheet', async () => {
    const mock = api();
    const { container } = renderInBusiness(
      <BalanceSheetPrint slug="example-cement" businessId={BID} />,
      { me: owner },
    );
    expect(await screen.findByRole('heading', { level: 1, name: 'Balance Sheet' })).toBeVisible();
    const url = mock.calls.find((c) => c.path === `${B}/balance-sheet`)!.url;
    expect(url).toContain('date=2026-10-31');
    expect(url).toContain('compareDate=2026-09-30');
    const cash = within(screen.getByRole('table', { name: 'Assets' })).getByRole('row', {
      name: /Cash/,
    });
    expect(cash).toHaveTextContent('৳70,000৳90,000−৳20,000');
    expect(screen.getByRole('table', { name: 'Liabilities and equity' })).toBeInTheDocument();
    // The period's records: totals first, then every one of them.
    const records = screen.getByRole('table', { name: 'Transactions in this period' });
    expect(within(records).getByRole('row', { name: /Money in/ })).toHaveTextContent('1৳45,000');
    const lists = mock.calls.filter((c) => c.path === `${B}/balance-sheet/transactions`);
    expect(lists).toHaveLength(4);
    expect(lists.every((c) => c.url.includes('all=true'))).toBe(true);
    const moneyIn = within(screen.getByRole('table', { name: 'Money in' }));
    expect(moneyIn.getByRole('row', { name: /COL-0007/ })).toHaveTextContent('Sample Store One');
    expect(moneyIn.getByRole('row', { name: /^Total/ })).toHaveTextContent('৳45,000');
    expect(screen.getByText('Balanced')).toBeInTheDocument();
    expect(screen.getByText('Approved by')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to the report' })).toHaveAttribute(
      'href',
      '/b/example-cement/balance-sheet?date=2026-10-15',
    );
    await expectNoA11yViolations(container);
  });

  it('leaves the comparison out when the page did, and says when the sides disagree', async () => {
    nav.search = 'date=2026-10-15&compare=0';
    api({ difference: '500.00', balanced: false });
    renderInBusiness(<BalanceSheetPrint slug="example-cement" businessId={BID} />, { me: owner });
    expect(await screen.findByText('Difference ৳500')).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Previous' })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Change' })).not.toBeInTheDocument();
  });

  it('still prints when a list is too long for one print, and says what is left out', async () => {
    api({}, true);
    renderInBusiness(<BalanceSheetPrint slug="example-cement" businessId={BID} />, { me: owner });
    expect(await screen.findByText(/2,400 entries are too many for one print/)).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'Sales' })).not.toBeInTheDocument();
    const totals = within(screen.getByRole('table', { name: 'Transactions in this period' }));
    expect(totals.getByRole('row', { name: /Sales/ })).toHaveTextContent('2,400৳900');
    expect(screen.getByRole('table', { name: 'Money in' })).toBeInTheDocument();
  });
});
