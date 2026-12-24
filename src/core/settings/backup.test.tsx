import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { managerMe, ownerMe } from '../../../test/fixtures/me';
import { apiError, json, mockApi, renderInBusiness } from '../../../test/settings-utils';
import { expectNoA11yViolations } from '../../../test/utils';
import { ToastProvider } from '@/core/ui/toast';
import { BackupCard, BackupReminder } from './backup';

const saved = vi.hoisted(() => ({ file: vi.fn() }));
vi.mock('@/core/lib/save-file', () => ({ saveFile: saved.file }));

const STATUS = 'GET /admin/backup';
const TAKE = 'POST /admin/backup';
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
const statusOf = (lastBackupAt: string | null) => ({
  [STATUS]: () => json(200, { lastBackupAt }),
});
const zip = () =>
  new Response('PK', {
    status: 200,
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': 'attachment; filename="business-backup-2026-12-24.zip"',
    },
  });

beforeEach(() => saved.file.mockClear());
afterEach(() => vi.unstubAllGlobals());

const render = (ui: React.ReactElement, me = ownerMe, locale: 'en' | 'bn' = 'en') =>
  renderInBusiness(<ToastProvider>{ui}</ToastProvider>, { me, locale });

async function openDialog() {
  await userEvent.click(screen.getByRole('button', { name: 'Download backup' }));
  return screen.getByRole('dialog', { name: 'Download the full backup' });
}

describe('<BackupCard>', () => {
  it('is only for the platform owner, and asks the API nothing for others', () => {
    const { calls } = mockApi({});
    render(<BackupCard />, managerMe);
    expect(screen.queryByText('Full backup')).not.toBeInTheDocument();
    expect(calls).toEqual([]);
  });

  it('says when the last one was, or that there never was one', async () => {
    mockApi(statusOf(daysAgo(3)));
    const { unmount } = render(<BackupCard />);
    expect(await screen.findByText(/^Last backup: .* \(3 days ago\)$/)).toBeInTheDocument();
    unmount();
    mockApi(statusOf(null));
    render(<BackupCard />);
    expect(await screen.findByText('No backup has been taken yet.')).toBeInTheDocument();
  });

  it('downloads: password in the body only, file saved, date refreshed, password gone', async () => {
    let last: string | null = null;
    const { calls } = mockApi({
      [STATUS]: () => json(200, { lastBackupAt: last }),
      [TAKE]: () => {
        last = new Date().toISOString();
        return zip();
      },
    });
    const { queryClient } = render(<BackupCard />);
    const dialog = await openDialog();
    const submit = within(dialog).getByRole('button', { name: 'Download' });
    expect(submit).toBeDisabled();
    await userEvent.type(within(dialog).getByLabelText('Your password'), 'owner-password-1');
    await userEvent.click(submit);

    expect(await screen.findByText(/^Backup downloaded/)).toBeInTheDocument();
    const call = calls.find((c) => c.method === 'POST')!;
    expect(call.body).toEqual({ password: 'owner-password-1', language: 'en' });
    expect(call.url).not.toContain('owner-password-1');
    const [blob, name] = saved.file.mock.calls[0] as [Blob, string];
    expect(blob.size).toBe(2);
    expect(name).toBe('business-backup-2026-12-24.zip');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByText(/\(today\)$/)).toBeInTheDocument();
    await waitFor(() => expect(queryClient.getMutationCache().getAll()).toEqual([]));
  });

  it('keeps the dialog open on a wrong password and on a server refusal', async () => {
    let answer = () => apiError(400, 'PASSWORD_INVALID', 'password');
    mockApi({ ...statusOf(null), [TAKE]: () => answer() });
    render(<BackupCard />);
    const dialog = await openDialog();
    const password = within(dialog).getByLabelText('Your password');
    await userEvent.type(password, 'wrong{Enter}');
    await waitFor(() =>
      expect(password).toHaveAccessibleDescription('The password is not correct.'),
    );
    expect(password).toHaveValue('');

    answer = () => apiError(409, 'BACKUP_TOO_LARGE');
    await userEvent.type(password, 'owner-password-1{Enter}');
    expect(await within(dialog).findByText(/too much data/)).toBeInTheDocument();
    expect(saved.file).not.toHaveBeenCalled();
  });

  it('saves nothing when the connection breaks halfway', async () => {
    mockApi({
      ...statusOf(null),
      [TAKE]: () =>
        new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(new TextEncoder().encode('PK'));
              controller.error(new Error('cut'));
            },
          }),
          { status: 200 },
        ),
    });
    render(<BackupCard />);
    const dialog = await openDialog();
    await userEvent.type(within(dialog).getByLabelText('Your password'), 'owner-password-1{Enter}');
    await waitFor(() => expect(within(dialog).getByRole('alert')).not.toBeEmptyDOMElement());
    expect(saved.file).not.toHaveBeenCalled();
  });

  it('is in Bengali in bn and has no basic accessibility violations', async () => {
    mockApi(statusOf(daysAgo(12)));
    const { container } = render(<BackupCard />, ownerMe, 'bn');
    expect(screen.getByRole('heading', { name: 'সম্পূর্ণ ব্যাকআপ' })).toBeInTheDocument();
    expect(await screen.findByText(/১২ দিন আগে/)).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });
});

describe('<BackupReminder>', () => {
  const reminder = <BackupReminder businessSlug="example-cement" />;

  it.each([
    ['never taken', null],
    ['a week old', daysAgo(7)],
  ])('shows when due: %s', async (_name, last) => {
    mockApi(statusOf(last));
    render(reminder);
    expect(await screen.findByText('Time to take a new backup')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to backup' })).toHaveAttribute(
      'href',
      '/b/example-cement/settings/users',
    );
  });

  it('stays away when there is a recent one, and for everyone else', async () => {
    const { calls } = mockApi(statusOf(daysAgo(6)));
    const { queryClient, unmount } = render(reminder);
    await waitFor(() => expect(calls).toHaveLength(1));
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(screen.queryByText('Time to take a new backup')).not.toBeInTheDocument();
    unmount();
    render(reminder, managerMe);
    expect(calls).toHaveLength(1);
  });
});
