import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@/core/auth/types';
import { OWNER_PERMISSIONS, business, managerMe } from '../../../../../test/fixtures/me';
import { apiError, json, mockApi, renderInBusiness } from '../../../../../test/settings-utils';
import { expectNoA11yViolations } from '../../../../../test/utils';
import { AreaDialog } from '../areas/area-dialog';
import type { TerritoryTree } from '../types';
import { PlaceFilters } from './place-filters';
import { TerritoryPanel } from './territory-panel';
import { areasOf, areasUnder, childrenOf, marketsOf, routesOf, territoriesOf } from './tree';

const nav = vi.hoisted(() => ({ search: '', replace: vi.fn(), push: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: nav.replace,
    push: nav.push,
    back: vi.fn(),
    prefetch: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => '/b/example-cement/customers/territory',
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
const stamp = { createdAt: '2026-12-29T08:00:00.000Z', updatedAt: '2026-12-29T08:00:00.000Z' };
const base = { sortOrder: 0, isActive: true, version: 1, customerCount: 0, ...stamp };

const TREE: TerritoryTree = {
  zones: [{ ...base, id: 'zn1', nameEn: 'Kishoreganj', nameBn: 'কিশোরগঞ্জ', customerCount: 3 }],
  territories: [
    {
      ...base,
      id: 'tr1',
      nameEn: 'Bhairab Territory',
      nameBn: 'ভৈরব টেরিটরি',
      zoneId: 'zn1',
      customerCount: 3,
    },
    { ...base, id: 'tr2', nameEn: 'Loose', nameBn: 'আলাদা', zoneId: null },
  ],
  areas: [
    {
      ...base,
      id: 'ar1',
      nameEn: 'Bhairab',
      nameBn: 'ভৈরব',
      territoryId: 'tr1',
      customerCount: 2,
    },
    {
      ...base,
      id: 'ar2',
      nameEn: 'Kuliarchar',
      nameBn: 'কুলিয়ারচর',
      territoryId: 'tr1',
      customerCount: 1,
    },
    { ...base, id: 'ar3', nameEn: 'Austagram', nameBn: 'অষ্টগ্রাম', territoryId: null },
  ],
  routes: [
    {
      ...base,
      id: 'rt1',
      nameEn: 'Station Road',
      nameBn: 'স্টেশন রোড',
      areaId: 'ar1',
      customerCount: 1,
    },
    {
      ...base,
      id: 'rt2',
      nameEn: 'Old Road',
      nameBn: 'পুরনো রোড',
      areaId: 'ar1',
      isActive: false,
    },
  ],
  markets: [
    { ...base, id: 'mk1', nameEn: 'Bazar', nameBn: 'বাজার', routeId: 'rt1', customerCount: 1 },
  ],
  customersWithoutArea: 4,
};
const treeRoute = { [`GET ${B}/territory`]: () => json(200, TREE) };

describe('tree helpers', () => {
  it('finds children by parent (null = unplaced) and the areas under a zone or territory', () => {
    expect(territoriesOf(TREE, 'zn1').map((n) => n.id)).toEqual(['tr1']);
    expect(territoriesOf(TREE, null).map((n) => n.id)).toEqual(['tr2']);
    expect(areasOf(TREE, null).map((n) => n.id)).toEqual(['ar3']);
    expect(routesOf(TREE, 'ar1').map((n) => n.id)).toEqual(['rt1', 'rt2']);
    expect(marketsOf(TREE, 'rt1').map((n) => n.id)).toEqual(['mk1']);
    expect(childrenOf(TREE, 'zone', null)).toHaveLength(1);
    expect(areasUnder(TREE, { zoneId: 'zn1' }).map((n) => n.id)).toEqual(['ar1', 'ar2']);
    expect(areasUnder(TREE, { territoryId: 'tr2' })).toEqual([]);
    expect(areasUnder(TREE, {})).toHaveLength(3);
  });
});

describe('<TerritoryPanel>', () => {
  it('draws the tree with groups, counts linking to customers, and a11y', async () => {
    mockApi(treeRoute);
    const { container } = renderInBusiness(
      <TerritoryPanel slug="example-cement" businessId={BID} />,
      {
        me: managerMe,
      },
    );
    expect(await screen.findByText('Station Road')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Territories without a zone' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Areas without a territory' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kishoreganj: 3 customers' })).toHaveAttribute(
      'href',
      `${B}/customers?zone=zn1`,
    );
    expect(screen.getByRole('link', { name: 'Bazar: 1 customer' })).toHaveAttribute(
      'href',
      `${B}/customers?market=mk1`,
    );
    expect(screen.getByRole('link', { name: 'Show them' })).toHaveAttribute(
      'href',
      `${B}/customers?hasArea=false`,
    );
    // The inactive route shows until "Show inactive too" is cleared.
    expect(screen.getByText('Old Road')).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText('Show inactive too'));
    expect(screen.queryByText('Old Road')).not.toBeInTheDocument();
    // Collapsing a node hides what is under it.
    await userEvent.click(
      screen.getByRole('button', { name: 'Show or hide what is under Kishoreganj' }),
    );
    expect(screen.queryByText('Station Road')).not.toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('manager makes a zone that is also a territory; a duplicate name marks the field', async () => {
    let first = true;
    const { calls } = mockApi({
      ...treeRoute,
      [`POST ${B}/zones`]: () =>
        first
          ? ((first = false), apiError(409, 'ZONE_NAME_DUPLICATE', 'nameEn'))
          : json(201, { ...base, id: 'zn2', nameEn: 'Narsingdi', nameBn: 'নরসিংদী' }),
    });
    const { invalidate } = renderInBusiness(
      <TerritoryPanel slug="example-cement" businessId={BID} />,
      { me: managerMe },
    );
    await userEvent.click(await screen.findByRole('button', { name: 'New zone' }));
    const dialog = screen.getByRole('dialog', { name: 'New zone' });
    await userEvent.type(within(dialog).getByLabelText('Name (English)'), 'Narsingdi');
    await userEvent.type(within(dialog).getByLabelText('Name (Bangla)'), 'নরসিংদী');
    await userEvent.click(within(dialog).getByLabelText('This zone is also a territory'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create' }));
    expect(
      await within(dialog).findByText('This zone name is already used in this business.'),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Name (English)')).toHaveAttribute('aria-invalid', 'true');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create' }));
    expect(await screen.findByText('Created.')).toBeInTheDocument();
    expect(calls.filter((c) => c.method === 'POST').at(-1)!.body).toEqual({
      nameEn: 'Narsingdi',
      nameBn: 'নরসিংদী',
      alsoTerritory: true,
    });
    const keys = invalidate.mock.calls.map(([f]) => JSON.stringify(f?.queryKey));
    expect(keys).toEqual(
      expect.arrayContaining([
        JSON.stringify(['dealership', BID, 'territory']),
        JSON.stringify(['dealership', BID, 'areas']),
        JSON.stringify(['dealership', BID, 'customers']),
      ]),
    );
  });

  it('adds a route to an area from its Actions menu; the area is required and preset', async () => {
    const { calls } = mockApi({
      ...treeRoute,
      [`POST ${B}/routes`]: () =>
        json(201, { ...base, id: 'rt3', nameEn: 'Ghat Road', nameBn: 'ঘাট রোড', areaId: 'ar2' }),
    });
    renderInBusiness(<TerritoryPanel slug="example-cement" businessId={BID} />, {
      me: managerMe,
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Actions for Kuliarchar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add a route here' }));
    const dialog = screen.getByRole('dialog', { name: 'New route' });
    expect(within(dialog).getByLabelText('Area')).toHaveValue('ar2');
    await userEvent.type(within(dialog).getByLabelText('Name (English)'), 'Ghat Road');
    await userEvent.type(within(dialog).getByLabelText('Name (Bangla)'), 'ঘাট রোড');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create' }));
    expect(await screen.findByText('Created.')).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({
      nameEn: 'Ghat Road',
      nameBn: 'ঘাট রোড',
      areaId: 'ar2',
    });
  });

  it('moves a territory out of its zone (null) and deactivates a market with a reason', async () => {
    const { calls } = mockApi({
      ...treeRoute,
      [`PATCH ${B}/territories/tr1`]: () => json(200, { ...TREE.territories[0], zoneId: null }),
      [`PATCH ${B}/markets/mk1`]: () => json(200, { ...TREE.markets[0], isActive: false }),
    });
    renderInBusiness(<TerritoryPanel slug="example-cement" businessId={BID} />, {
      me: meWith(OWNER_PERMISSIONS),
    });
    await userEvent.click(
      await screen.findByRole('button', { name: 'Actions for Bhairab Territory' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit Bhairab Territory' });
    await userEvent.selectOptions(within(dialog).getByLabelText('Zone'), '');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Saved.')).toBeInTheDocument();
    expect(calls.find((c) => c.path.endsWith('/territories/tr1'))!.body).toEqual({ zoneId: null });

    await userEvent.click(screen.getByRole('button', { name: 'Actions for Bazar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Deactivate' }));
    const confirm = screen.getByRole('dialog');
    await userEvent.type(within(confirm).getByRole('textbox'), 'market closed');
    await userEvent.click(within(confirm).getByRole('button', { name: 'Deactivate' }));
    expect(await screen.findByText('Status saved.')).toBeInTheDocument();
    expect(calls.find((c) => c.path.endsWith('/markets/mk1'))!.body).toEqual({
      isActive: false,
      reason: 'market closed',
    });
  });

  it('read-only user (territory.view only) gets no add, edit or deactivate; Bengali', async () => {
    mockApi(treeRoute);
    renderInBusiness(<TerritoryPanel slug="example-cement" businessId={BID} />, {
      me: meWith(['customer.view', 'territory.view']),
      locale: 'bn',
    });
    expect(await screen.findByText('স্টেশন রোড')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'জোন ছাড়া টেরিটরি' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'নতুন জোন' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /কাজ$/ })).not.toBeInTheDocument();
  });

  it('empty business shows the empty state', async () => {
    mockApi({
      [`GET ${B}/territory`]: () =>
        json(200, {
          zones: [],
          territories: [],
          areas: [],
          routes: [],
          markets: [],
          customersWithoutArea: 0,
        }),
    });
    renderInBusiness(<TerritoryPanel slug="example-cement" businessId={BID} />, {
      me: managerMe,
    });
    expect(await screen.findByText('No territory yet')).toBeInTheDocument();
  });
});

describe('<AreaDialog> territory', () => {
  it('puts a new area in a territory; clearing it on edit sends null', async () => {
    const { calls } = mockApi({
      ...treeRoute,
      [`POST ${B}/customer-areas`]: () => json(201, { ...TREE.areas[2], id: 'ar9' }),
      [`PATCH ${B}/customer-areas/ar1`]: () => json(200, { ...TREE.areas[0], territoryId: null }),
    });
    const onSaved = vi.fn();
    const { unmount } = renderInBusiness(
      <AreaDialog
        area={null}
        onClose={vi.fn()}
        onSaved={onSaved}
        slug="example-cement"
        businessId={BID}
      />,
      { me: managerMe },
    );
    const territory = await screen.findByLabelText('Territory');
    await userEvent.selectOptions(territory, 'tr2');
    await userEvent.type(screen.getByLabelText('Name (English)'), 'Bajitpur');
    await userEvent.type(screen.getByLabelText('Name (Bangla)'), 'বাজিতপুর');
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    await vi.waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({
      nameEn: 'Bajitpur',
      nameBn: 'বাজিতপুর',
      territoryId: 'tr2',
    });
    unmount();

    renderInBusiness(
      <AreaDialog
        area={{ ...TREE.areas[0]! }}
        onClose={vi.fn()}
        onSaved={onSaved}
        slug="example-cement"
        businessId={BID}
      />,
      { me: managerMe },
    );
    await userEvent.selectOptions(await screen.findByLabelText('Territory'), '');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await vi.waitFor(() =>
      expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({ territoryId: null }),
    );
  });
});

describe('<PlaceFilters>', () => {
  it('narrows each level by the one above and clears the levels below on change', async () => {
    mockApi(treeRoute);
    const setParams = vi.fn();
    renderInBusiness(
      <PlaceFilters
        slug="example-cement"
        businessId={BID}
        params={{ zoneId: 'zn1', areaId: 'ar1' }}
        setParams={setParams}
      />,
      { me: managerMe },
    );
    // The chain appears once the tree has loaded.
    await screen.findByLabelText('Zone');
    const area = screen.getByLabelText('Area');
    // Areas of the zone only, plus "No area yet".
    expect(
      within(area)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['All areas', 'No area yet', 'Bhairab', 'Kuliarchar']);
    expect(screen.getByLabelText('Route')).toBeInTheDocument();
    expect(screen.queryByLabelText('Market')).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Zone'), '');
    expect(setParams).toHaveBeenLastCalledWith({
      zone: undefined,
      territory: undefined,
      area: undefined,
      route: undefined,
      market: undefined,
    });
    await userEvent.selectOptions(area, '__none__');
    expect(setParams).toHaveBeenLastCalledWith({
      area: undefined,
      hasArea: 'false',
      route: undefined,
      market: undefined,
    });
  });

  it('without territory.view only the area list (from customer-areas)', async () => {
    mockApi({
      [`GET ${B}/customer-areas`]: () => json(200, { items: [{ ...TREE.areas[0] }] }),
    });
    renderInBusiness(
      <PlaceFilters slug="example-cement" businessId={BID} params={{}} setParams={vi.fn()} />,
      { me: meWith(['customer.view']) },
    );
    expect(await screen.findByRole('option', { name: 'Bhairab' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Zone')).not.toBeInTheDocument();
  });
});
