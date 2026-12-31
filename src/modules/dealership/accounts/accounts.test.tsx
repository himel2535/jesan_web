import { fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@/core/auth/types';
import { OWNER_PERMISSIONS, business, managerMe } from '../../../../test/fixtures/me';
import { json, mockApi, renderInBusiness } from '../../../../test/settings-utils';
import { expectNoA11yViolations } from '../../../../test/utils';
import { AccountsView } from './accounts-view';
import { LEDGER_RESPONSE, NEGATIVE_SUMMARY, SUMMARY } from './fixtures';

const B = '/b/example-cement';
const BID = 'b1';

const nav = vi.hoisted(() => ({
  search: '',
  replace: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/b/example-cement/accounts',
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

function setupRoutes(overrides: Record<string, () => Response> = {}) {
  return mockApi({
    [`GET ${B}/accounts/summary`]: () => json(200, SUMMARY),
    [`GET ${B}/accounts/ledger`]: () => json(200, LEDGER_RESPONSE),
    ...overrides,
  });
}

describe('Summary cards', () => {
  it('shows 5 KPI cards with correct money values', async () => {
    setupRoutes();
    const { container } = renderInBusiness(
      <AccountsView slug="example-cement" businessId={BID} />,
      { me: meWith(OWNER_PERMISSIONS) },
    );
    expect(await screen.findByText('৳2,50,000')).toBeInTheDocument();
    expect(screen.getByText('৳1,80,000')).toBeInTheDocument();
    expect(screen.getByText('৳70,000')).toBeInTheDocument();
    expect(screen.getByText('৳45,000')).toBeInTheDocument();
    expect(screen.getByText('৳12,000')).toBeInTheDocument();
    expect(screen.queryByText('+ Manual Entry')).not.toBeInTheDocument();
    expect(screen.queryByText('+ Supplier Payment')).not.toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('names the net as cash flow and says on the card that it is not profit', async () => {
    setupRoutes();
    renderInBusiness(<AccountsView slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    // The old labels were "Total income / Total expense / Net", which read as a profit and
    // loss statement; this page measures cash, and a positive profit with a negative net cash
    // flow is normal, not a contradiction.
    expect(await screen.findByText('Net cash flow')).toBeInTheDocument();
    expect(screen.getByText('Total money in')).toBeInTheDocument();
    expect(screen.getByText('Total money out')).toBeInTheDocument();
    expect(screen.queryByText('Total income')).toBeNull();
    expect(
      screen.getByText(/This is not profit; see Reports → Combined for profit/),
    ).toBeInTheDocument();
    expect(screen.getByText(/Sales are not here/)).toBeInTheDocument();
  });

  it('shows a negative net with a minus sign, not an advance badge', async () => {
    setupRoutes({
      [`GET ${B}/accounts/summary`]: () => json(200, NEGATIVE_SUMMARY),
    });
    renderInBusiness(<AccountsView slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    expect(await screen.findByText('-৳5,000')).toBeInTheDocument();
    expect(screen.queryByText('Advance')).not.toBeInTheDocument();
  });
});

describe('Ledger table', () => {
  it('renders ledger rows from the API', async () => {
    setupRoutes();
    const { container } = renderInBusiness(
      <AccountsView slug="example-cement" businessId={BID} />,
      { me: meWith(OWNER_PERMISSIONS) },
    );
    expect(await screen.findByText('Monthly collection')).toBeInTheDocument();
    expect(screen.getByText('৳50,000')).toBeInTheDocument();
    expect(screen.getByText('৳10,000')).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('void rows have line-through styling', async () => {
    setupRoutes();
    renderInBusiness(<AccountsView slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    expect(await screen.findByText('Misc income')).toBeInTheDocument();
    const voidRow = screen.getByText('Misc income').closest('tr')!;
    expect(voidRow.className).toMatch(/line-through/);
  });
});

describe('Ledger on a phone', () => {
  it('shows a card for each entry with its amount, a void one dimmed, and no table', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: false,
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    setupRoutes();
    const { container } = renderInBusiness(
      <AccountsView slug="example-cement" businessId={BID} />,
      { me: meWith(OWNER_PERMISSIONS) },
    );
    const note = await screen.findByText('Monthly collection');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(note.closest('li')).toHaveTextContent('৳50,000');
    const voided = screen.getByText('Misc income').closest('li')!;
    expect(voided.className).toMatch(/opacity-60/);
    expect(voided).toHaveTextContent('Void');
    await expectNoA11yViolations(container);
  });
});

describe('Fiscal-year window', () => {
  it('opens on the fiscal year, summary and ledger alike', async () => {
    const { calls } = setupRoutes();
    renderInBusiness(<AccountsView slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    await screen.findByText('৳2,50,000');
    // The months the owner typed in Opening Balance sit earlier in the year; on a current-month
    // window they were invisible until a filter was touched.
    for (const path of [`${B}/accounts/summary`, `${B}/accounts/ledger`]) {
      const call = calls.find((one) => one.path === path);
      const asked = new URL(String(call?.url), 'http://localhost');
      expect(asked.searchParams.get('from')).toMatch(/^\d{4}-07-01$/);
      expect(asked.searchParams.get('to')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    // The window is in the date inputs too, so the owner can see what they are looking at.
    expect((screen.getByLabelText('From') as HTMLInputElement).value).toMatch(/^\d{4}-07-01$/);
  });

  it('"This fiscal year" asks for 1 July to today', async () => {
    setupRoutes();
    renderInBusiness(<AccountsView slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    await screen.findByText('৳2,50,000');
    fireEvent.click(screen.getByRole('button', { name: 'This fiscal year' }));
    expect(nav.replace).toHaveBeenCalledTimes(1);
    const target = String(nav.replace.mock.calls[0]?.[0]);
    const search = new URLSearchParams(target.split('?')[1]);
    expect(search.get('from')).toMatch(/^\d{4}-07-01$/);
    expect(search.get('to')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
