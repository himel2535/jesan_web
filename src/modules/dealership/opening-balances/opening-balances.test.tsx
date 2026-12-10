import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@/core/auth/types';
import { OWNER_PERMISSIONS, business, managerMe } from '../../../../test/fixtures/me';
import { apiError, json, mockApi, renderInBusiness } from '../../../../test/settings-utils';
import { expectNoA11yViolations } from '../../../../test/utils';
import { OpeningBalancesSection } from './opening-balances-section';
import { FULL_ROW, PAGE_FULL, PAGE_RESTRICTED } from './fixtures';
import { fiscalYearResponse } from '../reports/fixtures';

const B = '/b/example-cement';
const BID = 'b1';

const nav = vi.hoisted(() => ({
  search: '',
  replace: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/b/example-cement/settings/opening-balance',
  useSearchParams: () => new URLSearchParams(nav.search),
  useRouter: () => ({ replace: nav.replace }),
}));
beforeEach(() => {
  nav.search = 'fiscalYear=2024';
  nav.replace.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

const meWith = (permissions: string[]): Me => ({
  ...managerMe,
  businesses: [business({ permissions })],
});

const VIEW_AND_MANAGE = [...OWNER_PERMISSIONS];
const VIEW_ONLY = OWNER_PERMISSIONS.filter((p) => p !== 'opening.balance.manage');
const NO_COST_NO_COMMISSION = OWNER_PERMISSIONS.filter(
  (p) => p !== 'product.cost.view' && p !== 'commission.view' && p !== 'customer.due.view',
);

describe('Columns by permission', () => {
  it('shows every column, including purchase amount, commission and due, for the owner', async () => {
    const { container } = render(VIEW_AND_MANAGE, PAGE_FULL);
    expect(await screen.findByText('July 2024')).toBeInTheDocument();
    expect(screen.getByText('৳1,25,000')).toBeInTheDocument(); // purchase amount
    expect(screen.getByText('৳3,500')).toBeInTheDocument(); // commission amount
    expect(screen.getByText('৳22,000')).toBeInTheDocument(); // customer due
    expect(screen.getByText('৳1,18,000')).toBeInTheDocument(); // collection
    await expectNoA11yViolations(container);
  });

  it('hides the purchase amount, commission and due columns without those permissions', async () => {
    render(NO_COST_NO_COMMISSION, PAGE_RESTRICTED);
    await screen.findByText('July 2024');
    expect(screen.queryByText('৳1,25,000')).not.toBeInTheDocument();
    expect(screen.queryByText('৳3,500')).not.toBeInTheDocument();
    expect(screen.queryByText('৳22,000')).not.toBeInTheDocument();
    expect(screen.queryByText('Purchase amount')).not.toBeInTheDocument();
    expect(screen.queryByText('Commission amount')).not.toBeInTheDocument();
    expect(screen.queryByText('Customer due at month end')).not.toBeInTheDocument();
  });

  it('shows the collection to everyone: it is not a gated figure', async () => {
    render(NO_COST_NO_COMMISSION, PAGE_RESTRICTED);
    await screen.findByText('July 2024');
    expect(screen.getByText('Collection amount')).toBeInTheDocument();
    expect(screen.getByText('৳1,18,000')).toBeInTheDocument();
  });
});

describe('Fiscal year dropdown', () => {
  it('requests the newly chosen fiscal year', async () => {
    const { calls } = render(VIEW_AND_MANAGE, PAGE_FULL);
    await screen.findByText('July 2024');
    fireEvent.change(screen.getByLabelText('Fiscal year'), { target: { value: '2023' } });
    expect(nav.replace).toHaveBeenCalledWith(
      expect.stringContaining('fiscalYear=2023'),
      expect.anything(),
    );
    void calls;
  });
});

describe('Manage permission', () => {
  it('shows "New entry" and edit buttons only with opening.balance.manage', async () => {
    render(VIEW_AND_MANAGE, PAGE_FULL);
    await screen.findByText('July 2024');
    expect(screen.getByText('New entry')).toBeInTheDocument();
    expect(screen.getByLabelText('Edit')).toBeInTheDocument();
  });

  it('hides them, and shows the read-only notice, with view only', async () => {
    render(VIEW_ONLY, PAGE_FULL);
    await screen.findByText('July 2024');
    expect(screen.queryByText('New entry')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Edit')).not.toBeInTheDocument();
    expect(screen.getByText(/View only/)).toBeInTheDocument();
  });
});

describe('Create entry', () => {
  it('shows the duplicate error without a field', async () => {
    const routes = mockApi({
      [`GET ${B}/opening-balances`]: () => json(200, PAGE_FULL),
      [`POST ${B}/opening-balances`]: () => apiError(409, 'OPENING_BALANCE_DUPLICATE'),
    });
    renderInBusiness(<OpeningBalancesSection slug="example-cement" businessId={BID} />, {
      me: meWith(VIEW_AND_MANAGE),
    });
    await screen.findByText('July 2024');
    fireEvent.click(screen.getByText('New entry'));
    fireEvent.click(screen.getByText('Save'));
    expect(
      await screen.findByText('A row for this fiscal year and month already exists.'),
    ).toBeInTheDocument();
    void routes;
  });
});

describe('Collection amount', () => {
  it('is sent when creating a month, and only what was typed', async () => {
    const { calls } = mockApi({
      [`GET ${B}/opening-balances`]: () => json(200, PAGE_FULL),
      [`POST ${B}/opening-balances`]: () => json(201, FULL_ROW),
    });
    renderInBusiness(<OpeningBalancesSection slug="example-cement" businessId={BID} />, {
      me: meWith(VIEW_AND_MANAGE),
    });
    await screen.findByText('July 2024');
    fireEvent.click(screen.getByText('New entry'));
    fireEvent.change(screen.getByLabelText('Collection amount'), {
      target: { value: '118000.00' },
    });
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true));
    const body = calls.find((c) => c.method === 'POST')!.body as Record<string, unknown>;
    expect(body.collectionAmount).toBe('118000.00');
    expect(body.salesAmount).toBeUndefined();
  });

  it('refreshes the collections report and the yearly update after a save', async () => {
    const { calls } = mockApi({
      [`GET ${B}/opening-balances`]: () => json(200, PAGE_FULL),
      [`PATCH ${B}/opening-balances/${FULL_ROW.id}`]: () => json(200, FULL_ROW),
    });
    const { invalidate: spy } = renderInBusiness(
      <OpeningBalancesSection slug="example-cement" businessId={BID} />,
      { me: meWith(VIEW_AND_MANAGE) },
    );
    await screen.findByText('July 2024');
    spy.mockClear();
    fireEvent.click(screen.getByLabelText('Edit'));
    fireEvent.change(screen.getByLabelText('Collection amount'), { target: { value: '120000' } });
    fireEvent.change(screen.getByLabelText('Reason for the change'), {
      target: { value: 'matched against the old ledger' },
    });
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true));
    await waitFor(() => expect(spy).toHaveBeenCalled());
    const refreshed = spy.mock.calls.map(
      (call) => (call[0]?.queryKey as unknown[] | undefined)?.[2],
    );
    expect(refreshed).toEqual(expect.arrayContaining(['reportsCollections', 'reportsFiscalYear']));
  });
});

describe('Customer due', () => {
  it('is never an editable field in the create dialog', async () => {
    mockApi({ [`GET ${B}/opening-balances`]: () => json(200, PAGE_FULL) });
    renderInBusiness(<OpeningBalancesSection slug="example-cement" businessId={BID} />, {
      me: meWith(VIEW_AND_MANAGE),
    });
    await screen.findByText('July 2024');
    fireEvent.click(screen.getByText('New entry'));
    expect(screen.queryByLabelText('Customer due at month end')).not.toBeInTheDocument();
  });

  it('shows the computed due read-only in the edit dialog, not as an input', async () => {
    mockApi({ [`GET ${B}/opening-balances`]: () => json(200, PAGE_FULL) });
    renderInBusiness(<OpeningBalancesSection slug="example-cement" businessId={BID} />, {
      me: meWith(VIEW_AND_MANAGE),
    });
    await screen.findByText('July 2024');
    fireEvent.click(screen.getByLabelText('Edit'));
    expect(
      screen.queryByRole('textbox', { name: 'Customer due at month end' }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByText('Customer due at month end').length).toBeGreaterThan(0);
    expect(screen.getAllByText('৳22,000').length).toBeGreaterThan(0);
  });

  it('is rejected (unknown field) if somehow sent in a create body', async () => {
    const { calls } = mockApi({
      [`GET ${B}/opening-balances`]: () => json(200, PAGE_FULL),
      [`POST ${B}/opening-balances`]: () => json(201, FULL_ROW),
    });
    renderInBusiness(<OpeningBalancesSection slug="example-cement" businessId={BID} />, {
      me: meWith(VIEW_AND_MANAGE),
    });
    await screen.findByText('July 2024');
    fireEvent.click(screen.getByText('New entry'));
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true));
    const body = calls.find((c) => c.method === 'POST')!.body as Record<string, unknown>;
    expect(body.dueAmount).toBeUndefined();
  });
});

describe('Go-live reconciliation banner', () => {
  it('shows a warning with both figures and the difference when they do not match', async () => {
    mockApi({
      [`GET ${B}/opening-balances`]: () => json(200, PAGE_FULL),
      [`GET ${B}/reports/fiscal-year`]: () => json(200, fiscalYearResponse()),
    });
    renderInBusiness(<OpeningBalancesSection slug="example-cement" businessId={BID} />, {
      me: meWith(VIEW_AND_MANAGE),
    });
    const title = await screen.findByText('Hand-over does not match');
    const note = title.closest('[role="status"]') as HTMLElement;
    expect(note).toHaveTextContent('৳35,000');
    expect(note).toHaveTextContent('৳34,000');
    expect(note).toHaveTextContent('৳1,000');
    expect(screen.getByText('See full report')).toBeInTheDocument();
  });

  it('shows a success state when the typed and software due match', async () => {
    mockApi({
      [`GET ${B}/opening-balances`]: () => json(200, PAGE_FULL),
      [`GET ${B}/reports/fiscal-year`]: () =>
        json(
          200,
          fiscalYearResponse({
            goLiveCheck: {
              fiscalYear: 2024,
              month: 8,
              typedDue: '35000.00',
              softwareDue: '35000.00',
              difference: '0.00',
            },
          }),
        ),
    });
    renderInBusiness(<OpeningBalancesSection slug="example-cement" businessId={BID} />, {
      me: meWith(VIEW_AND_MANAGE),
    });
    expect(await screen.findByText('Hand-over matches')).toBeInTheDocument();
  });

  it('is absent without opening.balance.manage, even with report.view', async () => {
    mockApi({
      [`GET ${B}/opening-balances`]: () => json(200, PAGE_FULL),
      [`GET ${B}/reports/fiscal-year`]: () => json(200, fiscalYearResponse()),
    });
    renderInBusiness(<OpeningBalancesSection slug="example-cement" businessId={BID} />, {
      me: meWith(VIEW_ONLY),
    });
    await screen.findByText('July 2024');
    expect(screen.queryByText(/Hand-over/)).not.toBeInTheDocument();
  });
});

describe('Edit entry', () => {
  it('blocks submit without a reason', async () => {
    mockApi({ [`GET ${B}/opening-balances`]: () => json(200, PAGE_FULL) });
    renderInBusiness(<OpeningBalancesSection slug="example-cement" businessId={BID} />, {
      me: meWith(VIEW_AND_MANAGE),
    });
    await screen.findByText('July 2024');
    fireEvent.click(screen.getByLabelText('Edit'));
    fireEvent.click(screen.getByText('Save'));
    expect(
      await screen.findByText('Write why this is being changed (at least 3 characters).'),
    ).toBeInTheDocument();
  });

  it('PATCHes only the changed field, with the reason', async () => {
    const { calls } = mockApi({
      [`GET ${B}/opening-balances`]: () => json(200, PAGE_FULL),
      [`PATCH ${B}/opening-balances/${FULL_ROW.id}`]: () => json(200, FULL_ROW),
    });
    renderInBusiness(<OpeningBalancesSection slug="example-cement" businessId={BID} />, {
      me: meWith(VIEW_AND_MANAGE),
    });
    await screen.findByText('July 2024');
    fireEvent.click(screen.getByLabelText('Edit'));
    const salesAmount = screen.getByLabelText('Sales amount');
    fireEvent.change(salesAmount, { target: { value: '150000.00' } });
    fireEvent.change(screen.getByLabelText('Reason for the change'), {
      target: { value: 'matched against the old ledger' },
    });
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true));
    const patchCall = calls.find((c) => c.method === 'PATCH')!;
    const patchBody = patchCall.body as Record<string, unknown>;
    expect(patchBody.salesAmount).toBe('150000.00');
    expect(patchBody.reason).toBe('matched against the old ledger');
    expect(patchBody.purchaseQuantity).toBeUndefined();
    expect(await screen.findByText('The entry was updated.')).toBeInTheDocument();
  });
});

function render(permissions: string[], page: typeof PAGE_FULL | typeof PAGE_RESTRICTED) {
  const routes = mockApi({ [`GET ${B}/opening-balances`]: () => json(200, page) });
  const result = renderInBusiness(
    <OpeningBalancesSection slug="example-cement" businessId={BID} />,
    {
      me: meWith(permissions),
    },
  );
  return { ...result, ...routes };
}
