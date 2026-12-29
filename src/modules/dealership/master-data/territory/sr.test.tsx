import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@/core/auth/types';
import { business, managerMe } from '../../../../../test/fixtures/me';
import { apiError, json, mockApi, renderInBusiness } from '../../../../../test/settings-utils';
import { expectNoA11yViolations } from '../../../../../test/utils';
import type { SrAssignment, TerritoryTree } from '../types';
import { SrAssignmentsPanel } from './sr-assignments-panel';
import { TerritoryPanel } from './territory-panel';

const nav = vi.hoisted(() => ({ search: '', replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: nav.replace,
    push: vi.fn(),
    back: vi.fn(),
    prefetch: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => '/b/example-cement/customers/salesmen',
  useSearchParams: () => new URLSearchParams(nav.search),
}));
beforeEach(() => {
  nav.search = '';
  nav.replace.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

const BID = 'b1';
const B = '/b/example-cement';
const meWith = (permissions: string[]): Me => ({
  ...managerMe,
  businesses: [business({ permissions })],
});
const ASSIGNER = ['customer.view', 'territory.view', 'territory.manage', 'sr.assign'];
const stamp = { createdAt: '2026-12-29T08:00:00.000Z', updatedAt: '2026-12-29T08:00:00.000Z' };
const base = { sortOrder: 0, isActive: true, customerCount: 0, ...stamp };
const KARIM = { id: 'u1', name: 'Karim' };
const RAHIM = { id: 'u2', name: 'Rahim' };

const TREE: TerritoryTree = {
  zones: [],
  territories: [
    {
      ...base,
      id: 'tr1',
      nameEn: 'Bhairab Territory',
      nameBn: 'ভৈরব টেরিটরি',
      zoneId: null,
      sr: { ...KARIM, assignmentId: 'sa1' },
    },
  ],
  areas: [
    { ...base, id: 'ar1', nameEn: 'Bhairab', nameBn: 'ভৈরব', territoryId: 'tr1', sr: null },
    {
      ...base,
      id: 'ar2',
      nameEn: 'Kuliarchar',
      nameBn: 'কুলিয়ারচর',
      territoryId: 'tr1',
      sr: { ...RAHIM, assignmentId: 'sa2' },
    },
    { ...base, id: 'ar3', nameEn: 'Austagram', nameBn: 'অষ্টগ্রাম', territoryId: null, sr: null },
  ],
  routes: [],
  markets: [],
  customersWithoutArea: 0,
};
const routes = {
  [`GET ${B}/territory`]: () => json(200, TREE),
  [`GET ${B}/sr-assignments/salesmen`]: () => json(200, { items: [KARIM, RAHIM] }),
};

describe('salesmen on the territory tree', () => {
  it('shows who is in charge: own, through the territory, or nobody', async () => {
    mockApi(routes);
    const { container } = renderInBusiness(
      <TerritoryPanel slug="example-cement" businessId={BID} />,
      { me: meWith(ASSIGNER) },
    );
    expect(await screen.findByText('SR: Karim')).toBeInTheDocument();
    expect(screen.getByText('SR: Karim (territory)')).toBeInTheDocument(); // Bhairab
    expect(screen.getByText('SR: Rahim')).toBeInTheDocument(); // Kuliarchar's own
    expect(screen.getByText('No SR')).toBeInTheDocument(); // Austagram
    await expectNoA11yViolations(container);
  });

  it('assigns a salesman to an area nobody has; no handover', async () => {
    const { calls } = mockApi({
      ...routes,
      [`POST ${B}/sr-assignments`]: () => json(201, {}),
    });
    renderInBusiness(<TerritoryPanel slug="example-cement" businessId={BID} />, {
      me: meWith(ASSIGNER),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for Austagram' }));
    await userEvent.click(screen.getByRole('button', { name: 'Assign a salesman' }));
    const dialog = screen.getByRole('dialog', { name: 'Salesman for Austagram' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(within(dialog).getByText('This field is required.')).toBeInTheDocument();
    await userEvent.selectOptions(await within(dialog).findByLabelText('Salesman (SR)'), 'u2');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Salesman assigned.')).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({ userId: 'u2', areaId: 'ar3' });
  });

  it('hands a territory over (replace) and leaves out the salesman already in charge', async () => {
    const { calls } = mockApi({
      ...routes,
      [`POST ${B}/sr-assignments`]: () => json(201, {}),
    });
    renderInBusiness(<TerritoryPanel slug="example-cement" businessId={BID} />, {
      me: meWith(ASSIGNER),
    });
    await userEvent.click(
      await screen.findByRole('button', { name: 'Actions for Bhairab Territory' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Hand over to another salesman' }));
    const dialog = screen.getByRole('dialog', { name: 'Salesman for Bhairab Territory' });
    expect(within(dialog).getByText(/Karim is in charge now/)).toBeInTheDocument();
    const select = await within(dialog).findByLabelText('Salesman (SR)');
    await screen.findByRole('option', { name: 'Rahim' });
    expect(within(select).queryByRole('option', { name: 'Karim' })).not.toBeInTheDocument();
    await userEvent.selectOptions(select, 'u2');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Salesman assigned.')).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({
      userId: 'u2',
      territoryId: 'tr1',
      replace: true,
    });
  });

  it('shows the API message when someone else took the area meanwhile', async () => {
    mockApi({
      ...routes,
      [`POST ${B}/sr-assignments`]: () => apiError(409, 'AREA_ALREADY_ASSIGNED', 'areaId'),
    });
    renderInBusiness(<TerritoryPanel slug="example-cement" businessId={BID} />, {
      me: meWith(ASSIGNER),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for Austagram' }));
    await userEvent.click(screen.getByRole('button', { name: 'Assign a salesman' }));
    const dialog = screen.getByRole('dialog', { name: 'Salesman for Austagram' });
    await userEvent.selectOptions(await within(dialog).findByLabelText('Salesman (SR)'), 'u1');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(
      await within(dialog).findByText(/Another salesman is in charge of this area now/),
    ).toBeInTheDocument();
  });

  it('ends a charge with an optional reason', async () => {
    const { calls } = mockApi({
      ...routes,
      [`POST ${B}/sr-assignments/sa2/end`]: () => json(200, {}),
    });
    renderInBusiness(<TerritoryPanel slug="example-cement" businessId={BID} />, {
      me: meWith(ASSIGNER),
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for Kuliarchar' }));
    await userEvent.click(screen.getByRole('button', { name: 'End the charge' }));
    const confirm = screen.getByRole('dialog', { name: "End Rahim's charge?" });
    await userEvent.type(within(confirm).getByLabelText('Reason'), 'left the job');
    await userEvent.click(within(confirm).getByRole('button', { name: 'End the charge' }));
    expect(await screen.findByText('Charge ended.')).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({ reason: 'left the job' });
  });

  it('without sr.assign: chips only, no salesman actions', async () => {
    mockApi(routes);
    renderInBusiness(<TerritoryPanel slug="example-cement" businessId={BID} />, {
      me: meWith(['customer.view', 'territory.view', 'territory.manage']),
    });
    expect(await screen.findByText('SR: Karim')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Austagram' }));
    expect(screen.queryByRole('button', { name: 'Assign a salesman' })).not.toBeInTheDocument();
  });
});

const ROW: SrAssignment = {
  id: 'sa1',
  user: KARIM,
  area: null,
  territory: { id: 'tr1', nameEn: 'Bhairab Territory', nameBn: 'ভৈরব টেরিটরি' },
  startsOn: '2026-12-01',
  endsOn: null,
  endReason: null,
  createdAt: stamp.createdAt,
};

describe('salesmen history', () => {
  it('lists charges with place, dates and reason; the status filter goes to the URL', async () => {
    const { calls } = mockApi({
      [`GET ${B}/sr-assignments`]: () =>
        json(200, {
          items: [
            ROW,
            {
              ...ROW,
              id: 'sa0',
              user: RAHIM,
              territory: null,
              area: { id: 'ar1', nameEn: 'Bhairab', nameBn: 'ভৈরব' },
              endsOn: '2026-12-20',
              endReason: 'Handed over',
            },
          ],
          page: 1,
          pageSize: 10,
          total: 2,
        }),
    });
    const { container } = renderInBusiness(
      <SrAssignmentsPanel slug="example-cement" businessId={BID} />,
      { me: meWith(['customer.view', 'territory.view']) },
    );
    expect(await screen.findByRole('rowheader', { name: 'Karim' })).toBeInTheDocument();
    expect(screen.getByText('Bhairab Territory')).toBeInTheDocument();
    expect(screen.getByText('Now')).toBeInTheDocument();
    expect(screen.getByText('Handed over')).toBeInTheDocument();
    expect(calls[0]!.url).toContain('status=open');
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'all');
    expect(nav.replace).toHaveBeenCalledWith('/b/example-cement/customers/salesmen?status=all', {
      scroll: false,
    });
    await expectNoA11yViolations(container);
  });

  it('shows the empty state', async () => {
    mockApi({
      [`GET ${B}/sr-assignments`]: () => json(200, { items: [], page: 1, pageSize: 10, total: 0 }),
    });
    renderInBusiness(<SrAssignmentsPanel slug="example-cement" businessId={BID} />, {
      me: meWith(['customer.view', 'territory.view']),
      locale: 'bn',
    });
    expect(await screen.findByText('কোনো বিক্রয়কর্মী দায়িত্বে নেই')).toBeInTheDocument();
  });
});
