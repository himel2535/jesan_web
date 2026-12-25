import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ownerMe } from '../../../../test/fixtures/me';
import { json, mockApi, renderInBusiness } from '../../../../test/settings-utils';
import { ExpenseForm } from '../expenses/expense-form';
import { BankAccountsView } from './accounts-view';
import { accountText, channelOf } from './label';
import { StatementView } from './statement-view';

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
  accountType: 'cc',
  overdraftLimit: '1000000.00',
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
          accounts: [{ ...account, balance: '900.00', available: '1000900.00' }],
          others: [{ method: 'bank', balance: '1500.00', unassigned: true }],
          total: '2400.00',
        }),
    });
    renderInBusiness(<BankAccountsView slug="example-cement" businessId="b1" />, { me });
    expect(await screen.findByText('1234567890')).toBeInTheDocument();
    // Branch and type have columns of their own; the limit and what is left of it are shown.
    const row = screen.getByText('1234567890').closest('tr')!;
    expect(within(row).getByText('৳900')).toBeInTheDocument();
    expect(within(row).getByRole('cell', { name: 'Agrabad' })).toBeInTheDocument();
    expect(within(row).getByRole('cell', { name: 'CC (cash credit)' })).toBeInTheDocument();
    expect(within(row).getByRole('cell', { name: '৳10,00,000' })).toBeInTheDocument();
    expect(within(row).getByText('৳10,00,900')).toBeInTheDocument();
    expect(screen.getByText(/account not set/)).toBeInTheDocument();
    expect(screen.getByText('৳2,400')).toBeInTheDocument();
    // The two summary cards add up the accounts themselves (BigInt, not the server).
    const bankMobileCard = screen.getByText('Bank & mobile').closest('article')!;
    expect(bankMobileCard).toHaveTextContent('৳900');
    expect(bankMobileCard).toHaveTextContent('Bank: ৳900');
    const ccCard = screen.getByText('CC/OD limit left').closest('article')!;
    expect(ccCard).toHaveTextContent('৳10,00,900');
    expect(ccCard).toHaveTextContent('Limit: ৳10,00,000');
    expect(ccCard).toHaveTextContent('Drawn: ৳0');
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
    expect(within(dialog).getByText('Choose the account type.')).toBeInTheDocument();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
    await userEvent.selectOptions(within(dialog).getByLabelText('Account type'), 'current');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create' }));
    await vi.waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true));
    const post = calls.find((c) => c.method === 'POST')!;
    expect(post.body).toEqual({
      channel: 'bank',
      bankName: 'BRAC',
      branchName: 'GEC',
      accountType: 'current',
      accountNumber: '99887766',
      accountName: 'Jesan',
    });
    expect(post.headers.get('Idempotency-Key')).toBeTruthy();
  });
});

describe('<StatementView>', () => {
  const statement = {
    account: { ...account, balance: '-200000.00', available: '800000.00' },
    from: '2026-12-01',
    to: '2026-12-25',
    openingBalance: '0.00',
    totalIn: '0.00',
    totalOut: '200000.00',
    closingBalance: '-200000.00',
    items: [],
    page: 1,
    pageSize: 10,
    total: 0,
  };
  const view = <StatementView slug="example-cement" businessId="b1" accountId="a1" />;

  it('shows the account and edits it there; a changed limit needs a reason', async () => {
    const { calls } = mockApi({
      [`GET ${B}/payment-accounts`]: list,
      [`GET ${B}/payment-accounts/a1/statement`]: () => json(200, statement),
      [`PATCH ${B}/payment-accounts/a1`]: () => json(200, account),
    });
    renderInBusiness(view, { me });
    expect(await screen.findByText('৳8,00,000')).toBeInTheDocument();
    expect(screen.getByText('CC (cash credit)')).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    const dialog = screen.getByRole('dialog');
    const limit = within(dialog).getByLabelText(/CC\/OD limit/);
    expect(within(dialog).queryByLabelText(/Reason/)).not.toBeInTheDocument();
    await userEvent.clear(limit);
    await userEvent.type(limit, '1500000');
    await userEvent.type(within(dialog).getByLabelText(/Reason/), 'The bank raised it');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true));
    expect(calls.find((c) => c.method === 'PATCH')!.body).toEqual({
      overdraftLimit: '1500000',
      reason: 'The bank raised it',
    });
  });

  it('has no Edit button without the permission', async () => {
    mockApi({
      [`GET ${B}/payment-accounts`]: list,
      [`GET ${B}/payment-accounts/a1/statement`]: () => json(200, statement),
    });
    const viewer = {
      ...me,
      businesses: me.businesses.map((b) => ({
        ...b,
        permissions: b.permissions.filter((p) => p !== 'payment.account.manage'),
      })),
    };
    renderInBusiness(view, { me: viewer });
    expect(await screen.findByText('৳8,00,000')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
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
