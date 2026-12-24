import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { managerMe, ownerMe } from '../../../test/fixtures/me';
import { apiError, json, mockApi, renderInBusiness } from '../../../test/settings-utils';
import { expectNoA11yViolations } from '../../../test/utils';
import { ToastProvider } from '@/core/ui/toast';
import { DangerZone } from './danger-zone';

const nav = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: nav.refresh, prefetch: vi.fn() }),
  usePathname: () => '/b/example-cement/settings/users',
  useSearchParams: () => new URLSearchParams(),
}));
afterEach(() => {
  vi.unstubAllGlobals();
  nav.refresh.mockClear();
});

const RESET = 'POST /admin/reset-database';
const render = (me = ownerMe, locale: 'en' | 'bn' = 'en') =>
  renderInBusiness(
    <ToastProvider>
      <DangerZone />
    </ToastProvider>,
    { me, locale },
  );

async function openDialog() {
  await userEvent.click(screen.getByRole('button', { name: 'Reset Database' }));
  return screen.getByRole('dialog', { name: 'Reset the whole database?' });
}

describe('<DangerZone> (development database reset)', () => {
  it('is only shown to the platform owner', () => {
    render(managerMe);
    expect(screen.queryByText('Danger Zone')).not.toBeInTheDocument();
  });

  it('keeps the confirm button off until a password and RESET are typed', async () => {
    mockApi({});
    render();
    const dialog = await openDialog();
    const submit = within(dialog).getByRole('button', { name: 'Delete all business data' });
    expect(submit).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText('Your password'), 'owner-password-1');
    await userEvent.type(within(dialog).getByLabelText('Type RESET to confirm'), 'reset');
    expect(submit).toBeDisabled();
    await userEvent.clear(within(dialog).getByLabelText('Type RESET to confirm'));
    await userEvent.type(within(dialog).getByLabelText('Type RESET to confirm'), 'RESET');
    expect(submit).toBeEnabled();
  });

  it('resets: sends only the body, shows a toast, refreshes all cached data, clears the password', async () => {
    const { calls } = mockApi({
      [RESET]: () => json(200, { truncatedCount: 33, truncatedTables: [], preservedTables: [] }),
    });
    const { invalidate } = render();
    const dialog = await openDialog();
    await userEvent.type(within(dialog).getByLabelText('Your password'), 'owner-password-1');
    await userEvent.type(within(dialog).getByLabelText('Type RESET to confirm'), 'RESET');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete all business data' }));

    expect(await screen.findByText(/33 tables were emptied/)).toBeInTheDocument();
    const call = calls.find((c) => c.path === '/admin/reset-database')!;
    expect(call.body).toEqual({ password: 'owner-password-1', confirmText: 'RESET' });
    expect(call.url).not.toContain('owner-password-1');
    // Every query is made stale: the filter matches any query.
    const filter = invalidate.mock.calls[0]![0] as { predicate: (q: unknown) => boolean };
    expect(filter.predicate({})).toBe(true);
    expect(nav.refresh).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByDisplayValue('owner-password-1')).not.toBeInTheDocument();
  });

  it('shows a wrong password under the field and clears it', async () => {
    mockApi({
      [RESET]: () => apiError(400, 'PASSWORD_INVALID', 'password'),
    });
    render();
    const dialog = await openDialog();
    const password = within(dialog).getByLabelText('Your password');
    await userEvent.type(password, 'wrong-password-1');
    await userEvent.type(within(dialog).getByLabelText('Type RESET to confirm'), 'RESET');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete all business data' }));
    await waitFor(() =>
      expect(password).toHaveAccessibleDescription('The password is not correct.'),
    );
    expect(password).toHaveValue('');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('tells in plain words when the server has the reset turned off', async () => {
    mockApi({
      [RESET]: () => apiError(403, 'DATABASE_RESET_NOT_ALLOWED'),
    });
    render();
    const dialog = await openDialog();
    await userEvent.type(within(dialog).getByLabelText('Your password'), 'owner-password-1');
    await userEvent.type(within(dialog).getByLabelText('Type RESET to confirm'), 'RESET');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete all business data' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/turned off on this server/);
  });

  it('offers a backup first, in place of the reset dialog', async () => {
    mockApi({});
    render();
    const dialog = await openDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Take a backup first' }));
    expect(screen.getByRole('dialog', { name: 'Download the full backup' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Reset the whole database?' })).toBeNull();
  });

  it('is in Bengali in bn and has no basic accessibility violations', async () => {
    mockApi({});
    const { container } = render(ownerMe, 'bn');
    expect(screen.getByRole('heading', { name: 'বিপজ্জনক অংশ' })).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });
});
