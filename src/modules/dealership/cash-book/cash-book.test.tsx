import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@/core/auth/types';
import { OWNER_PERMISSIONS, business, managerMe } from '../../../../test/fixtures/me';
import { json, mockApi, renderInBusiness } from '../../../../test/settings-utils';
import { expectNoA11yViolations } from '../../../../test/utils';
import { B, BID, cashBook } from '../expenses/fixtures';
import { CashBookDayDetailView } from './day-detail-view';
import { CashBookView } from './cash-book-view';

const nav = vi.hoisted(() => ({
  search: '',
  replace: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/b/example-cement/cashbook',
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

describe('<CashBookView>', () => {
  it('shows opening/closing balance, the method breakdown and day rows, all from the API', async () => {
    mockApi({ [`GET ${B}/cash-book`]: () => json(200, cashBook()) });
    const { container } = renderInBusiness(
      <CashBookView slug="example-cement" businessId={BID} />,
      { me: meWith(OWNER_PERMISSIONS) },
    );
    expect(await screen.findByText('৳12,000')).toBeInTheDocument(); // opening balance
    expect(screen.getAllByText('৳22,000').length).toBeGreaterThan(0); // closing balance
    const bankRow = screen.getByRole('row', { name: /Bank transfer/ });
    expect(bankRow).toHaveTextContent('৳3,500');
    const dayRow = screen.getByRole('row', { name: /17,800/ });
    expect(dayRow).toHaveTextContent('৳22,000');
    await expectNoA11yViolations(container);
  });

  it('prints the range on screen, from the filters’ own row', async () => {
    nav.search = 'from=2026-11-01&to=2026-11-30&page=2';
    mockApi({ [`GET ${B}/cash-book`]: () => json(200, cashBook()) });
    renderInBusiness(<CashBookView slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    const print = await screen.findByRole('link', { name: 'Print' });
    expect(print).toHaveAttribute(
      'href',
      '/b/example-cement/cashbook/print?from=2026-11-01&to=2026-11-30',
    );
    const filters = screen.getByRole('button', { name: 'All time' }).parentElement!;
    expect(filters).toContainElement(print);
  });

  it('counts commission in the day row, the totals and the method breakdown', async () => {
    mockApi({ [`GET ${B}/cash-book`]: () => json(200, cashBook()) });
    renderInBusiness(<CashBookView slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    // Commission receipts used to be left out of the cash book entirely, while the typed
    // opening-balance months added theirs: one figure, two rules.
    expect(await screen.findByRole('columnheader', { name: 'Commission' })).toBeInTheDocument();
    const dayRow = screen.getByRole('row', { name: /17,800/ });
    expect(dayRow).toHaveTextContent('৳3,500');
    // A receipt carries no method, so it is neither cash nor bank but still money in.
    const noMethod = screen.getByRole('row', { name: /No method recorded/ });
    expect(noMethod).toHaveTextContent('৳3,500');
    expect(screen.getByText('Collections + commission + other in')).toBeInTheDocument();
    expect(screen.getByText('Opening balance + total in − total out')).toBeInTheDocument();
  });

  it('names capital and transfers only when some moved', async () => {
    const base = cashBook();
    mockApi({
      [`GET ${B}/cash-book`]: () =>
        json(200, { ...base, totals: { ...base.totals, capitalIn: '50000.00' } }),
    });
    const { unmount } = renderInBusiness(<CashBookView slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    const box = await screen.findByTestId('cash-book-financing');
    expect(box).toHaveTextContent('Capital put in');
    expect(box).toHaveTextContent('৳50,000');
    unmount();
    mockApi({ [`GET ${B}/cash-book`]: () => json(200, base) });
    renderInBusiness(<CashBookView slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    await screen.findByRole('columnheader', { name: 'Commission' });
    expect(screen.queryByTestId('cash-book-financing')).not.toBeInTheDocument();
  });

  it('shows the typed opening-balance months as their own row on the first page', async () => {
    mockApi({
      [`GET ${B}/cash-book`]: () =>
        json(200, {
          ...cashBook(),
          openingFlows: { in: '7000.00', out: '2500.00', net: '4500.00' },
        }),
    });
    renderInBusiness(<CashBookView slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    const row = await screen.findByRole('row', { name: /Opening Balance/ });
    expect(row).toHaveTextContent('৳7,000');
    expect(row).toHaveTextContent('৳2,500');
    expect(row).toHaveTextContent('৳4,500');
  });

  it('changing the date range writes to the URL and resets the page', async () => {
    mockApi({ [`GET ${B}/cash-book`]: () => json(200, cashBook()) });
    renderInBusiness(<CashBookView slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    await screen.findByText('৳12,000');
    // The input is controlled and falls back to the fiscal-year default, so the value is set in
    // one change rather than typed character by character.
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-11-01' } });
    expect(nav.replace).toHaveBeenLastCalledWith('/b/example-cement/cashbook?from=2026-11-01', {
      scroll: false,
    });
  });

  it('opens on the fiscal year, so the typed Opening Balance months are already counted', async () => {
    const { calls } = mockApi({ [`GET ${B}/cash-book`]: () => json(200, cashBook()) });
    renderInBusiness(<CashBookView slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    await screen.findByText('৳12,000');
    const asked = new URL(String(calls.at(0)?.url), 'http://localhost');
    expect(asked.searchParams.get('from')).toMatch(/^\d{4}-07-01$/);
    expect(asked.searchParams.get('to')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    // The dates are in the inputs too, so the owner can see the window they are looking at.
    expect(screen.getByLabelText('From')).toHaveValue(asked.searchParams.get('from'));
  });

  it('"This fiscal year" asks for 1 July to today', async () => {
    mockApi({ [`GET ${B}/cash-book`]: () => json(200, cashBook()) });
    renderInBusiness(<CashBookView slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    await screen.findByText('৳12,000');
    await userEvent.click(screen.getByRole('button', { name: 'This fiscal year' }));
    const target = String(nav.replace.mock.calls.at(-1)?.[0]);
    const search = new URLSearchParams(target.split('?')[1]);
    expect(search.get('from')).toMatch(/^\d{4}-07-01$/);
    expect(search.get('to')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('phones get a card for each method and each day, with a visible Details link, and no table', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: false,
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    mockApi({
      [`GET ${B}/cash-book`]: () =>
        json(200, {
          ...cashBook(),
          openingFlows: { in: '7000.00', out: '2500.00', net: '4500.00' },
        }),
    });
    const { container } = renderInBusiness(
      <CashBookView slug="example-cement" businessId={BID} />,
      { me: meWith(OWNER_PERMISSIONS) },
    );
    expect(await screen.findByText('Bank transfer')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    const details = screen.getByRole('link', { name: /Details/ });
    expect(details).toHaveAttribute('href', '/b/example-cement/cashbook/2026-11-19');
    const card = details.closest('li')!;
    expect(card).toHaveTextContent('৳17,800');
    expect(card).toHaveTextContent('৳22,000');
    expect(screen.getByText('No method recorded').closest('li')).toHaveTextContent('৳3,500');
    expect(screen.getByText(/Opening Balance/).closest('li')).toHaveTextContent('৳4,500');
    await expectNoA11yViolations(container);
  });
});

describe('<CashBookDayDetailView>', () => {
  const entry = (over: Record<string, unknown>) => ({
    id: 'e1',
    code: null,
    type: 'collection',
    direction: 'in',
    amount: '9500.00',
    method: 'cash',
    referenceType: null,
    referenceId: null,
    entryDate: '2026-11-19',
    note: null,
    status: 'active',
    createdBy: { id: 'u1', name: 'Admin' },
    createdAt: '2026-11-19T10:30:00Z',
    details: { partyNameEn: 'Sample Store One', sourceCode: 'COL-0007' },
    ...over,
  });
  const day = {
    date: '2026-11-19',
    openingBalance: '12000.00',
    closingBalance: '19500.00',
    totals: { in: '9500.00', out: '2000.00', net: '7500.00', methodTransferred: '1000.00' },
    entriesIn: [entry({})],
    entriesOut: [
      entry({
        id: 'e2',
        type: 'expense',
        direction: 'out',
        amount: '2000.00',
        details: { partyNameEn: null, categoryNameEn: 'Salaries' },
      }),
    ],
    internalTransfers: [
      entry({
        id: 'e3',
        type: 'method_transfer',
        amount: '1000.00',
        details: { sourceCode: 'MT-0001', fromMethod: 'cash', toMethod: 'bank' },
      }),
    ],
  };

  it('phones get a card for each entry and transfer instead of tables', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: false,
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    mockApi({ [`GET ${B}/cash-book/2026-11-19`]: () => json(200, day) });
    const { container } = renderInBusiness(
      <CashBookDayDetailView slug="example-cement" businessId={BID} date="2026-11-19" />,
      { me: meWith(OWNER_PERMISSIONS) },
    );
    const party = await screen.findByText('Sample Store One');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(party.closest('li')).toHaveTextContent('৳9,500');
    expect(party.closest('li')).toHaveTextContent('COL-0007');
    expect(screen.getByText('Salaries').closest('li')).toHaveTextContent('৳2,000');
    const transfer = screen.getByText('MT-0001', { exact: false }).closest('li')!;
    expect(transfer).toHaveTextContent('৳1,000');
    await expectNoA11yViolations(container);
  });

  it('shows "Salary" as the type and the employee as the party, not the "Salary" category', async () => {
    mockApi({
      [`GET ${B}/cash-book/2026-11-19`]: () =>
        json(200, {
          ...day,
          entriesOut: [
            entry({
              id: 'e4',
              type: 'expense',
              direction: 'out',
              amount: '15000.00',
              details: { partyNameEn: 'Nasima', categoryNameEn: 'Salary', isSalary: true },
            }),
          ],
        }),
    });
    renderInBusiness(
      <CashBookDayDetailView slug="example-cement" businessId={BID} date="2026-11-19" />,
      { me: meWith(OWNER_PERMISSIONS) },
    );
    const party = await screen.findByText('Nasima');
    const row = party.closest('tr')!;
    expect(row).toHaveTextContent('Salary');
    expect(row).toHaveTextContent('৳15,000');
  });
});
