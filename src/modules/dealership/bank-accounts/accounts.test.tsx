import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ownerMe } from '../../../../test/fixtures/me';
import { json, mockApi, renderInBusiness } from '../../../../test/settings-utils';
import { ExpenseForm } from '../expenses/expense-form';
import { BankAccountsView } from './accounts-view';
import { accountText, channelOf } from './label';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: vi.fn(),
    push: vi.fn(),
    back: vi.fn(),
    prefetch: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => '/b/example-cement/bank-accounts',
  useSearchParams: () => new URLSearchParams(),
}));
afterEach(() => vi.unstubAllGlobals());

const B = '/b/example-cement';
const me = {
  ...ownerMe,
  businesses: ownerMe.businesses.map((b) => ({
    ...b,
    permissions: [...b.permissions, 'payment.account.manage', 'cashbook.view'],
  })),
};
const account = {
  id: 'a1',
  channel: 'bank',
  bankName: 'DBBL',
  accountName: 'Jesan Traders',
  numberLast4: '7890',
  accountNumber: '1234567890',
  branchName: 'Agrabad',
  note: null,
  isActive: true,
  version: 1,
  createdAt: '2026-12-22T00:00:00Z',
};
const list = () => json(200, { items: [account], channels: ['bank', 'bkash'] });

describe('account text and channel', () => {
  it('names the bank and the last four digits; a cheque goes into a bank account', () => {
    expect(accountText(account)).toBe('DBBL ••7890');
    expect(accountText({ ...account, bankName: null })).toBe('Jesan Traders ••7890');
    expect(channelOf('cheque')).toBe('bank');
    expect(channelOf('bkash')).toBe('bkash');
  });
});

describe('<BankAccountsView>', () => {
  it('shows what each account holds, the money outside accounts and the total', async () => {
    mockApi({
      [`GET ${B}/payment-accounts`]: list,
      [`GET ${B}/payment-accounts/balances`]: () =>
        json(200, {
          accounts: [{ ...account, balance: '900.00' }],
          others: [{ method: 'bank', balance: '1500.00', unassigned: true }],
          total: '2400.00',
        }),
    });
    renderInBusiness(<BankAccountsView slug="example-cement" businessId="b1" />, { me });
    expect(await screen.findByText('1234567890')).toBeInTheDocument();
    expect(await screen.findByText('৳900')).toBeInTheDocument();
    expect(screen.getByText(/account not set/)).toBeInTheDocument();
    expect(screen.getByText('৳2,400')).toBeInTheDocument();
  });

  it('adds an account with its bank, branch, number and name', async () => {
    const { calls } = mockApi({
      [`GET ${B}/payment-accounts`]: list,
      [`POST ${B}/payment-accounts`]: () => json(201, account),
    });
    renderInBusiness(<BankAccountsView slug="example-cement" businessId="b1" />, { me });
    await userEvent.click(await screen.findByRole('button', { name: /Add account/ }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/Bank name/), 'BRAC');
    await userEvent.type(within(dialog).getByLabelText(/Branch name/), 'GEC');
    await userEvent.type(within(dialog).getByLabelText(/Account number/), '99887766');
    await userEvent.type(within(dialog).getByLabelText(/Account name/), 'Jesan');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create' }));
    await vi.waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true));
    const post = calls.find((c) => c.method === 'POST')!;
    expect(post.body).toEqual({
      channel: 'bank',
      bankName: 'BRAC',
      branchName: 'GEC',
      accountNumber: '99887766',
      accountName: 'Jesan',
    });
    expect(post.headers.get('Idempotency-Key')).toBeTruthy();
  });
});

describe('the account on a payment form', () => {
  it('is asked only for a method that has accounts, and is sent with the payment', async () => {
    const { calls } = mockApi({
      [`GET ${B}/expense-methods`]: () => json(200, { items: ['cash', 'bank'] }),
      [`GET ${B}/expense-categories`]: () =>
        json(200, {
          items: [{ id: 'c1', nameEn: 'Rent', nameBn: 'ভাড়া', isActive: true }],
          page: 1,
          pageSize: 10,
          total: 1,
        }),
      [`GET ${B}/payment-accounts`]: list,
      [`POST ${B}/expenses`]: () => json(201, { id: 'x1' }),
    });
    renderInBusiness(<ExpenseForm slug="example-cement" businessId="b1" />, { me });
    const method = await screen.findByLabelText(/Method/);
    expect(screen.queryByLabelText('Account')).not.toBeInTheDocument();
    await userEvent.selectOptions(method, 'bank');
    // One account only: it is chosen by itself.
    expect(await screen.findByLabelText('Account')).toHaveValue('a1');
    await userEvent.type(screen.getByLabelText(/Amount/), '50');
    await userEvent.click(screen.getByRole('button', { name: /Save|Create|Record/ }));
    await vi.waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true));
    expect(calls.find((c) => c.method === 'POST')!.body).toMatchObject({
      method: 'bank',
      accountId: 'a1',
    });
  });
});
