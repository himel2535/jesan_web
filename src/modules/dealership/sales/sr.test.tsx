import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@/core/auth/types';
import { MANAGER_PERMISSIONS, business, managerMe } from '../../../../test/fixtures/me';
import { apiError, json, mockApi, renderInBusiness } from '../../../../test/settings-utils';
import { choose, expectNoA11yViolations } from '../../../../test/utils';
import type { TerritoryTree } from '../master-data/types';
import {
  B,
  BID,
  WHOLE_UNIT,
  collection,
  collectionsSummary,
  customerRecord,
  orderSummary,
  page,
  salesSummary,
  unitsRoute,
} from './fixtures';
import { CollectionDetail } from './collections/collection-detail';
import { CollectionForm } from './collections/collection-form';
import { CollectionsList } from './collections/collections-list';
import { OrdersList } from './orders/orders-list';

const nav = vi.hoisted(() => ({ search: '', replace: vi.fn(), push: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: nav.replace,
    push: nav.push,
    back: vi.fn(),
    prefetch: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => '/b/example-cement/sales',
  useSearchParams: () => new URLSearchParams(nav.search),
}));
beforeEach(() => {
  nav.search = '';
  nav.replace.mockReset();
  nav.push.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

const meWith = (permissions: string[]): Me => ({
  ...managerMe,
  businesses: [business({ permissions })],
});
/** The manager puts salesmen in charge (`sr.assign`), so may filter and choose by salesman. */
const assigner = meWith([...MANAGER_PERMISSIONS, 'territory.all', 'sr.assign']);
/** An accountant: every area, but no list of salesmen. */
const noAssign = meWith(MANAGER_PERMISSIONS.filter((p) => p !== 'sr.assign'));

const KARIM = { id: 'u3', name: 'Karim' };
const stamp = { createdAt: '2026-12-29T08:00:00.000Z', updatedAt: '2026-12-29T08:00:00.000Z' };
const node = { sortOrder: 0, isActive: true, customerCount: 0, ...stamp };
const TREE: TerritoryTree = {
  zones: [],
  territories: [
    { ...node, id: 'tr1', nameEn: 'Bhairab T', nameBn: 'ভৈরব টে', zoneId: null, sr: null },
  ],
  areas: [
    { ...node, id: 'ar1', nameEn: 'Bhairab', nameBn: 'ভৈরব', territoryId: 'tr1', sr: null },
    { ...node, id: 'ar3', nameEn: 'Austagram', nameBn: 'অষ্টগ্রাম', territoryId: null, sr: null },
  ],
  routes: [],
  markets: [],
  customersWithoutArea: 0,
};
const place = {
  sr: KARIM,
  area: { id: 'ar1', nameEn: 'Bhairab', nameBn: 'ভৈরব' },
  territory: { id: 'tr1', nameEn: 'Bhairab T', nameBn: 'ভৈরব টে' },
};
const routes = {
  [`GET ${B}/product-units`]: unitsRoute(WHOLE_UNIT),
  [`GET ${B}/customers`]: () => json(200, page([customerRecord()])),
  [`GET ${B}/customers/cu1`]: () => json(200, customerRecord()),
  [`GET ${B}/collection-methods`]: () => json(200, { items: ['cash'] }),
  [`GET ${B}/orders/summary`]: () => json(200, salesSummary()),
  [`GET ${B}/collections/summary`]: () => json(200, collectionsSummary()),
  [`GET ${B}/territory`]: () => json(200, TREE),
  [`GET ${B}/sr-assignments/salesmen`]: () => json(200, { items: [KARIM] }),
};

describe('salesman (SR) and place on sales lists', () => {
  it('an SR column, and filters by salesman and by territory or area in the URL', async () => {
    mockApi({
      ...routes,
      [`GET ${B}/orders`]: () =>
        json(
          200,
          page([orderSummary(place), orderSummary({ id: 'o2', code: 'ORD-0002', sr: null })]),
        ),
    });
    const { container } = renderInBusiness(<OrdersList slug="example-cement" businessId={BID} />, {
      me: assigner,
    });
    const row = (await screen.findByRole('rowheader', { name: 'ORD-0001' })).closest('tr')!;
    expect(screen.getByRole('columnheader', { name: 'SR' })).toBeInTheDocument();
    expect(row).toHaveTextContent('Karim');
    const other = screen.getByRole('rowheader', { name: 'ORD-0002' }).closest('tr')!;
    expect(other).toHaveTextContent('No SR');

    const salesman = screen.getByLabelText('Salesman (SR)');
    await screen.findByRole('option', { name: 'Karim' });
    await userEvent.selectOptions(salesman, 'u3');
    expect(nav.replace).toHaveBeenLastCalledWith('/b/example-cement/sales?srId=u3', {
      scroll: false,
    });
    // One select over the tree: a whole territory, or one area (grouped by territory).
    const where = screen.getByLabelText('Territory or area');
    expect(
      within(where)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['All territories and areas', 'All of Bhairab T', 'Bhairab', 'Austagram']);
    await userEvent.selectOptions(where, 'All of Bhairab T');
    expect(nav.replace).toHaveBeenLastCalledWith('/b/example-cement/sales?territoryId=tr1', {
      scroll: false,
    });
    await userEvent.selectOptions(where, 'Austagram');
    expect(nav.replace).toHaveBeenLastCalledWith('/b/example-cement/sales?areaId=ar3', {
      scroll: false,
    });
    await expectNoA11yViolations(container);
  });

  it('sends the filters from the URL to the API', async () => {
    nav.search = 'srId=u3&areaId=ar1';
    const { calls } = mockApi({
      ...routes,
      [`GET ${B}/collections`]: () => json(200, page([{ ...collection(), ...place }])),
    });
    renderInBusiness(<CollectionsList slug="example-cement" businessId={BID} />, { me: assigner });
    await screen.findByRole('rowheader', { name: 'COL-0001' });
    expect(calls.find((c) => c.path === `${B}/collections`)!.url).toBe(
      '/api/v1/b/example-cement/collections?page=1&srId=u3&areaId=ar1',
    );
  });

  it('no salesman filter without sr.assign, and no SR column from an older API', async () => {
    const { calls } = mockApi({
      ...routes,
      [`GET ${B}/orders`]: () => json(200, page([orderSummary()])),
    });
    renderInBusiness(<OrdersList slug="example-cement" businessId={BID} />, { me: noAssign });
    await screen.findByRole('rowheader', { name: 'ORD-0001' });
    expect(screen.queryByLabelText('Salesman (SR)')).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'SR' })).not.toBeInTheDocument();
    expect(calls.some((c) => c.path === `${B}/sr-assignments/salesmen`)).toBe(false);
  });
});

describe('salesman (SR) on a collection', () => {
  it('the detail page says whose it is and where it was made', async () => {
    mockApi({
      ...routes,
      [`GET ${B}/collections/col1`]: () => json(200, { ...collection(), ...place }),
    });
    renderInBusiness(<CollectionDetail slug="example-cement" businessId={BID} id="col1" />, {
      me: assigner,
    });
    expect(await screen.findByText('Karim')).toBeInTheDocument();
    expect(screen.getByText('Salesman (SR)')).toBeInTheDocument();
    expect(screen.getByText('Bhairab · Bhairab T')).toBeInTheDocument();
  });

  it('the manager may name the salesman; left automatic, no srId is sent', async () => {
    const { calls } = mockApi({
      ...routes,
      [`GET ${B}/orders`]: () => json(200, page([])),
      [`POST ${B}/collections`]: () => json(201, collection({ id: 'col9' })),
    });
    renderInBusiness(<CollectionForm slug="example-cement" businessId={BID} />, { me: assigner });
    await choose(/Customer/, /C-00001/);
    await userEvent.type(screen.getByLabelText('Amount'), '500');
    await userEvent.selectOptions(screen.getByLabelText('Method'), 'cash');
    const sr = screen.getByLabelText('Salesman (SR)');
    expect(sr).toHaveValue('');
    expect(
      within(sr).getByRole('option', { name: "Automatic: the area's salesman" }),
    ).toBeInTheDocument();
    await screen.findByRole('option', { name: 'Karim' });
    await userEvent.selectOptions(sr, 'u3');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    const post = calls.find((c) => c.method === 'POST')!;
    expect(post.body).toMatchObject({ customerId: 'cu1', amount: '500', srId: 'u3' });
  });

  it('a refused salesman shows under the field', async () => {
    mockApi({
      ...routes,
      [`GET ${B}/orders`]: () => json(200, page([])),
      [`POST ${B}/collections`]: () => apiError(400, 'SR_NOT_FOUND_OR_INACTIVE', 'srId'),
    });
    renderInBusiness(<CollectionForm slug="example-cement" businessId={BID} />, { me: assigner });
    await choose(/Customer/, /C-00001/);
    await userEvent.type(screen.getByLabelText('Amount'), '500');
    await userEvent.selectOptions(screen.getByLabelText('Method'), 'cash');
    await screen.findByRole('option', { name: 'Karim' });
    await userEvent.selectOptions(screen.getByLabelText('Salesman (SR)'), 'u3');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(
      await screen.findByText('This person is not an active salesman of this business.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Salesman (SR)')).toHaveAttribute('aria-invalid', 'true');
  });

  it('no salesman field for someone who cannot see the salesmen', async () => {
    mockApi({ ...routes, [`GET ${B}/orders`]: () => json(200, page([])) });
    renderInBusiness(<CollectionForm slug="example-cement" businessId={BID} />, { me: noAssign });
    await screen.findByLabelText('Amount');
    expect(screen.queryByLabelText('Salesman (SR)')).not.toBeInTheDocument();
  });
});
