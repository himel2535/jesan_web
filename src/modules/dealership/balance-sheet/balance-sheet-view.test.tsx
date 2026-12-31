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
  useSearchParams: () => new URLSearchParams('view=monthly&date=2026-10-15'),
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
/** The lines of both sides of the sheet, top to bottom. */
const lineLabels = () => screen.getAllByRole('rowheader').map((cell) => cell.textContent);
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
    // The sheet's frame is there from the start; its figures and its verdict are not.
    const waiting = screen.getByText('Total assets').closest('.dash-tile') as HTMLElement;
    expect(waiting).not.toHaveTextContent('৳');
    expect(waiting.closest('[aria-busy="true"]')).not.toBeNull();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    const frame = lineLabels();
    await act(async () => send(json(200, sheet)));
    const tile = (await screen.findByText('Total assets', { selector: '.dash-tile *' })).closest(
      '.dash-tile',
    ) as HTMLElement;
    expect(within(tile).getByText('৳70,000')).toBeInTheDocument();
    expect(tile.closest('[aria-busy="true"]')).toBeNull();
    // Line for line the same tables, so nothing under them moved.
    expect(frame).toHaveLength(15);
    expect(lineLabels()).toEqual(frame);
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

  it('puts both lists and the totals on the page together, all asked for at once', async () => {
    const send: Record<string, () => void> = {};
    const list = records[`GET ${B}/balance-sheet/transactions`] as (c: { url: string }) => Response;
    const { calls } = mockApi({
      ...records,
      [`GET ${B}/balance-sheet`]: () => json(200, sheet),
      [`GET ${B}/balance-sheet/transactions`]: (call: { url: string }) =>
        new Promise<Response>((r) => {
          send[call.url.includes('list=in') ? 'in' : 'out'] = () => r(list(call));
        }),
    });
    show();
    expect(await screen.findByText('Balanced')).toBeInTheDocument();
    // The totals do not wait for the lists to be asked for, only to be shown.
    expect(calls.filter((c) => c.path.includes('/balance-sheet/'))).toHaveLength(3);
    await act(async () => send.in!());
    expect(screen.queryByText('Sample Store One')).not.toBeInTheDocument();
    expect(screen.queryByText('৳61,000')).not.toBeInTheDocument();
    await act(async () => send.out!());
    expect(await screen.findByText('Sample Store One')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Money out' })).toBeInTheDocument();
    expect(screen.getByText('৳61,000')).toBeInTheDocument();
  });

  it('phones get lists, not tables: each line with its amount, the earlier amount and the change', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: false,
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    mockApi({ ...records, [`GET ${B}/balance-sheet`]: () => json(200, sheet) });
    show();
    const tile = (await screen.findByText('Total assets', { selector: '.dash-tile *' })).closest(
      '.dash-tile',
    ) as HTMLElement;
    expect(await within(tile).findByText('৳70,000')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    const total = screen
      .getAllByRole('listitem')
      .find((li) => li.textContent?.includes('৳90,000') && li.textContent.includes('৳70,000'))!;
    expect(total).toBeDefined();
    expect(total).toHaveTextContent('৳70,000');
    expect(total).toHaveTextContent('Previous');
    expect(total).toHaveTextContent('৳90,000');
    expect(total).toHaveTextContent('−৳20,000');
    const record = screen.getByText('Sample Store One').closest('li')!;
    expect(record).toHaveTextContent('৳45,000');
    expect(record).toHaveTextContent('COL-0007');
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
