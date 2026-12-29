import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@/core/auth/types';
import { OWNER_PERMISSIONS, business, managerMe } from '../../../../../test/fixtures/me';
import { apiError, json, mockApi, renderInBusiness } from '../../../../../test/settings-utils';
import { expectNoA11yViolations, openMore } from '../../../../../test/utils';
import { AreaDetail } from './area-detail';
import { AreasPanel } from './areas-panel';

const nav = vi.hoisted(() => ({ search: '', replace: vi.fn(), push: vi.fn(), back: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: nav.replace,
    push: nav.push,
    back: nav.back,
    prefetch: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => '/b/example-cement/customers/areas',
  useSearchParams: () => new URLSearchParams(nav.search),
}));
beforeEach(() => {
  nav.search = '';
  nav.replace.mockReset();
  nav.push.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

const BID = 'b1';
const B = '/b/example-cement';
const meWith = (permissions: string[]): Me => ({
  ...managerMe,
  businesses: [business({ permissions })],
});
const ownerMe = meWith(OWNER_PERMISSIONS);

const bhairab = {
  id: 'ar1',
  nameEn: 'Bhairab',
  nameBn: 'ভৈরব',
  sortOrder: 0,
  isActive: true,
  createdAt: '2026-11-17T08:38:04.236Z',
  updatedAt: '2026-11-17T08:38:04.236Z',
};
const kuliarchar = {
  ...bhairab,
  id: 'ar2',
  nameEn: 'Kuliarchar',
  nameBn: 'কুলিয়ারচর',
  sortOrder: 10,
};
const areasRoute = {
  [`GET ${B}/customer-areas`]: () => json(200, { items: [bhairab, kuliarchar] }),
};

describe('<AreasPanel>', () => {
  it('creates an area (with display order); duplicate name (409) marks the name field', async () => {
    let first = true;
    const { calls } = mockApi({
      ...areasRoute,
      [`POST ${B}/customer-areas`]: () =>
        first
          ? ((first = false), apiError(409, 'AREA_NAME_DUPLICATE', 'nameEn'))
          : json(201, { ...bhairab, id: 'ar3', nameEn: 'Shibpur', nameBn: 'শিবপুর', sortOrder: 20 }),
    });
    const { invalidate } = renderInBusiness(<AreasPanel slug="example-cement" businessId={BID} />, {
      me: managerMe,
    });
    await userEvent.click(await screen.findByRole('button', { name: 'New area' }));
    const dialog = screen.getByRole('dialog', { name: 'New area' });
    await userEvent.type(within(dialog).getByLabelText('Name (English)'), 'Bhairab');
    await userEvent.type(within(dialog).getByLabelText('Name (Bangla)'), 'ভৈরব');
    await userEvent.type(within(dialog).getByLabelText('Display order'), '২০');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create' }));
    expect(
      await within(dialog).findByText('This area name is already used in this business.'),
    ).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({
      nameEn: 'Bhairab',
      nameBn: 'ভৈরব',
      sortOrder: 20,
    });

    await userEvent.clear(within(dialog).getByLabelText('Name (English)'));
    await userEvent.type(within(dialog).getByLabelText('Name (English)'), 'Shibpur');
    await userEvent.clear(within(dialog).getByLabelText('Name (Bangla)'));
    await userEvent.type(within(dialog).getByLabelText('Name (Bangla)'), 'শিবপুর');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create' }));
    expect(await screen.findByText('Created.')).toBeInTheDocument();
    // An area change refreshes areas, the territory tree and customers (rows show the area).
    const keys = invalidate.mock.calls.map(([f]) => JSON.stringify(f?.queryKey));
    expect(keys).toEqual(
      expect.arrayContaining([
        JSON.stringify(['dealership', BID, 'areas']),
        JSON.stringify(['dealership', BID, 'territory']),
        JSON.stringify(['dealership', BID, 'customers']),
      ]),
    );
    expect(
      keys.every((k) => k.includes('areas') || k.includes('territory') || k.includes('customers')),
    ).toBe(true);
  });

  it('view-only user sees the list read-only (no New area, no Deactivate)', async () => {
    mockApi(areasRoute);
    renderInBusiness(<AreasPanel slug="example-cement" businessId={BID} />, {
      me: meWith(['customer.view']),
    });
    expect(await screen.findByRole('rowheader', { name: 'Bhairab' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'New area' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Deactivate' })).not.toBeInTheDocument();
  });

  it('owner deactivates an area with a reason; Bengali; a11y', async () => {
    const { calls } = mockApi({
      ...areasRoute,
      [`PATCH ${B}/customer-areas/ar1`]: () => json(200, { ...bhairab, isActive: false }),
    });
    const { invalidate, container } = renderInBusiness(
      <AreasPanel slug="example-cement" businessId={BID} />,
      { me: ownerMe, locale: 'bn' },
    );
    await userEvent.click(await screen.findByRole('button', { name: 'ভৈরব-এর কাজ' }));
    await userEvent.click(screen.getByRole('button', { name: 'নিষ্ক্রিয় করুন' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByRole('textbox'), 'merged into Kuliarchar');
    await userEvent.click(within(dialog).getByRole('button', { name: 'নিষ্ক্রিয় করুন' }));
    expect(calls.find((c) => c.method === 'PATCH')!.body).toEqual({
      isActive: false,
      reason: 'merged into Kuliarchar',
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['dealership', BID, 'areas'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['dealership', BID, 'customers'] });
    await expectNoA11yViolations(container);
  });
});

describe('<AreaDetail>', () => {
  it('shows the area with a link to its customers; unknown id shows not found', async () => {
    mockApi(areasRoute);
    const { unmount } = renderInBusiness(
      <AreaDetail slug="example-cement" businessId={BID} id="ar1" />,
      { me: managerMe },
    );
    expect(await screen.findByRole('heading', { name: 'Bhairab' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Customers in this area' })).toHaveAttribute(
      'href',
      `${B}/customers?area=ar1`,
    );
    unmount();

    mockApi(areasRoute);
    renderInBusiness(<AreaDetail slug="example-cement" businessId={BID} id="nope" />, {
      me: managerMe,
    });
    expect(await screen.findByText('Not found')).toBeInTheDocument();
  });

  it('view-only user gets no Edit or Deactivate action', async () => {
    mockApi(areasRoute);
    renderInBusiness(<AreaDetail slug="example-cement" businessId={BID} id="ar1" />, {
      me: meWith(['customer.view']),
    });
    await screen.findByRole('heading', { name: 'Bhairab' });
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    await openMore();
    expect(screen.queryByRole('button', { name: 'Deactivate' })).not.toBeInTheDocument();
  });
});
