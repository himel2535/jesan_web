import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@/core/auth/types';
import { OWNER_PERMISSIONS, business, managerMe } from '../../../../test/fixtures/me';
import { json, mockApi, renderInBusiness } from '../../../../test/settings-utils';
import { expectNoA11yViolations } from '../../../../test/utils';
import { FiscalYearReport } from './fiscal-year-report';
import { B, BID, fiscalYearRestricted, fiscalYearResponse } from './fixtures';

const nav = vi.hoisted(() => ({
  search: '',
  replace: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/b/example-cement/reports/fiscal-year',
  useSearchParams: () => new URLSearchParams(nav.search),
  useRouter: () => ({ replace: nav.replace }),
}));
beforeEach(() => {
  nav.search = 'fiscalYear=2026';
  nav.replace.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

const meWith = (permissions: string[]): Me => ({
  ...managerMe,
  businesses: [business({ permissions })],
});

const show = (permissions: string[]) =>
  renderInBusiness(<FiscalYearReport slug="example-cement" businessId={BID} />, {
    me: meWith(permissions),
  });

describe('<FiscalYearReport>', () => {
  it('lists July to June with each month’s source, the year total and the due checks', async () => {
    const { calls } = mockApi({
      [`GET ${B}/reports/fiscal-year`]: () => json(200, fiscalYearResponse()),
    });
    const { container } = show(OWNER_PERMISSIONS);

    const july = await screen.findByRole('row', { name: /July 2026/ });
    expect(july).toHaveTextContent('Typed');
    expect(july).toHaveTextContent('৳1,25,000'); // purchase
    expect(july).toHaveTextContent('৳1,18,000'); // collection
    expect(july).toHaveTextContent('৳22,000'); // due at month end
    expect(screen.getByRole('row', { name: /September 2026/ })).toHaveTextContent('Software');
    expect(screen.getByRole('row', { name: /June 2027/ })).toHaveTextContent('Upcoming');

    // The year total and the due at the end come from the API, not summed here.
    const total = screen.getByRole('row', { name: /Year total/ });
    expect(total).toHaveTextContent('৳1,80,000');
    expect(total).toHaveTextContent('৳1,48,000');

    // A month that adds up says so; one that does not shows the gap.
    expect(screen.getByRole('row', { name: /September 2026/ })).toHaveTextContent('Matches');
    expect(screen.getByRole('row', { name: /August 2026/ })).toHaveTextContent('৳3,000');

    expect(calls[0]?.url).toContain('fiscalYear=2026');
    await expectNoA11yViolations(container);
  });

  it('shows advances in their own column and on the hand-over, never netted against due', async () => {
    const full = fiscalYearResponse();
    mockApi({
      [`GET ${B}/reports/fiscal-year`]: () =>
        json(200, {
          ...full,
          months: full.months.map((m) =>
            m.month === 9
              ? { ...m, dueAtEnd: '8000.00', advanceAtEnd: '5000.00' }
              : { ...m, advanceAtEnd: null },
          ),
          totals: { ...full.totals, dueAtEnd: '8000.00', advanceAtEnd: '5000.00' },
          goLiveCheck: { ...full.goLiveCheck!, softwareAdvance: '4000.00' },
        }),
    });
    show(OWNER_PERMISSIONS);
    const september = await screen.findByRole('row', { name: /September 2026/ });
    expect(screen.getByRole('columnheader', { name: 'Advance at month end' })).toBeInTheDocument();
    expect(september).toHaveTextContent('৳8,000');
    expect(september).toHaveTextContent('৳5,000');
    expect(september).not.toHaveTextContent('৳3,000');
    expect(screen.getByText('Software advance')).toBeInTheDocument();
    expect(screen.getByText('৳4,000')).toBeInTheDocument();
  });

  it('warns when the hand-over does not match, with both figures and the difference', async () => {
    mockApi({ [`GET ${B}/reports/fiscal-year`]: () => json(200, fiscalYearResponse()) });
    show(OWNER_PERMISSIONS);
    const note = await screen.findByRole('status');
    expect(note).toHaveTextContent('Hand-over does not match');
    expect(note).toHaveTextContent('August 2026');
    expect(note).toHaveTextContent('৳35,000');
    expect(note).toHaveTextContent('৳34,000');
    expect(note).toHaveTextContent('৳1,000');
  });

  it('says the hand-over matches when the difference is zero', async () => {
    mockApi({
      [`GET ${B}/reports/fiscal-year`]: () =>
        json(
          200,
          fiscalYearResponse({
            goLiveCheck: {
              fiscalYear: 2026,
              month: 8,
              typedDue: '35000.00',
              softwareDue: '35000.00',
              difference: '0.00',
            },
          }),
        ),
    });
    show(OWNER_PERMISSIONS);
    expect(await screen.findByRole('status')).toHaveTextContent('Hand-over matches');
  });

  it('has no purchase, bags bought, commission or due columns when the API leaves them out', async () => {
    mockApi({ [`GET ${B}/reports/fiscal-year`]: () => json(200, fiscalYearRestricted()) });
    show(['report.view']);
    const header = (await screen.findAllByRole('columnheader')).map((h) => h.textContent);
    expect(header).toContain('Sales');
    expect(header).toContain('Collection');
    for (const hidden of ['Purchase', 'Bags bought', 'Commission', 'Due at month end', 'Check']) {
      expect(header).not.toContain(hidden);
    }
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByText('৳1,25,000')).not.toBeInTheDocument();
    expect(within(screen.getByRole('row', { name: /July 2026/ })).queryByText('৳22,000')).toBe(
      null,
    );
  });

  it('asks for the fiscal year chosen in the dropdown', async () => {
    mockApi({ [`GET ${B}/reports/fiscal-year`]: () => json(200, fiscalYearResponse()) });
    show(OWNER_PERMISSIONS);
    await screen.findByRole('row', { name: /July 2026/ });
    await userEvent.selectOptions(
      screen.getByLabelText('Fiscal year'),
      screen.getByRole('option', { name: /FY 2025/ }),
    );
    expect(nav.replace).toHaveBeenCalledWith(
      expect.stringContaining('fiscalYear=2025'),
      expect.anything(),
    );
  });
});
