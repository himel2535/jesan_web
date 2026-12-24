import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@/core/auth/types';
import { OWNER_PERMISSIONS, business, managerMe } from '../../../../test/fixtures/me';
import { apiError, json, mockApi, renderInBusiness } from '../../../../test/settings-utils';
import { B, BID } from '../reports/fixtures';
import { BalanceSheetView } from './balance-sheet-view';
import { lines, snapshot } from './fixtures';

vi.mock('next/navigation', () => ({
  usePathname: () => '/b/example-cement/balance-sheet',
  useSearchParams: () => new URLSearchParams('date=2026-10-15'),
  useRouter: () => ({ replace: vi.fn() }),
}));
afterEach(() => vi.unstubAllGlobals());

const owner: Me = { ...managerMe, businesses: [business({ permissions: OWNER_PERMISSIONS })] };
const sheet = {
  current: snapshot('2026-10-31', '70000.00'),
  previous: snapshot('2026-09-30', '90000.00'),
  change: lines('-20000.00', '-20000.00'),
};
const records = {
  [`GET ${B}/balance-sheet/transactions`]: (call: { url: string }) => {
    const items = call.url.includes('list=in')
      ? [
          {
            id: 'r1',
            date: '2026-10-12',
            type: 'collection',
            party: 'Sample Store One',
            reference: 'COL-0007',
            amount: '45000.00',
          },
        ]
      : [];
    return json(200, {
      items,
      page: 1,
      pageSize: 10,
      total: items.length,
      totalAmount: items.length ? '45000.00' : '0.00',
    });
  },
  [`GET ${B}/balance-sheet/totals`]: () =>
    json(200, {
      from: '2026-10-01',
      to: '2026-10-31',
      salesAmount: '61000.00',
      purchasesAmount: '52000.00',
    }),
};
const show = () =>
  renderInBusiness(<BalanceSheetView slug="example-cement" businessId={BID} />, { me: owner });

describe('<BalanceSheetView>', () => {
  it('shows the records without waiting for the sheet, and the sheet when it comes', async () => {
    let send: (r: Response) => void = () => {};
    const { calls } = mockApi({
      ...records,
      [`GET ${B}/balance-sheet`]: () => new Promise<Response>((r) => (send = r)),
    });
    show();
    expect(await screen.findByText('Sample Store One')).toBeInTheDocument();
    expect(await screen.findByText('৳61,000')).toBeInTheDocument();
    expect(screen.getByText('৳52,000')).toBeInTheDocument();
    expect(screen.queryByText('Total assets')).not.toBeInTheDocument();
    await act(async () => send(json(200, sheet)));
    const tile = (await screen.findByText('Total assets', { selector: '.dash-tile *' })).closest(
      '.dash-tile',
    ) as HTMLElement;
    expect(within(tile).getByText('৳70,000')).toBeInTheDocument();
    // The sheet, money in, money out and one line of totals: nothing twice.
    expect(calls.map((call) => call.path).sort()).toEqual([
      `${B}/balance-sheet`,
      `${B}/balance-sheet/totals`,
      `${B}/balance-sheet/transactions`,
      `${B}/balance-sheet/transactions`,
    ]);
    const totals = calls.find((call) => call.path.endsWith('/totals'))!.url;
    expect(totals).toContain('from=2026-10-01&to=2026-10-31');
  });

  it('a sheet that failed can be asked for again; the records stay', async () => {
    let failed = false;
    mockApi({
      ...records,
      [`GET ${B}/balance-sheet`]: () => {
        if (failed) return json(200, sheet);
        failed = true;
        return apiError(500, 'INTERNAL_ERROR');
      },
    });
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Balanced')).toBeInTheDocument();
    expect(screen.getByText('Sample Store One')).toBeInTheDocument();
  });
});
