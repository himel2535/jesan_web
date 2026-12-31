import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@/core/auth/types';
import {
  MANAGER_PERMISSIONS,
  OWNER_PERMISSIONS,
  business,
  managerMe,
} from '../../../../test/fixtures/me';
import { apiError, json, mockApi, renderInBusiness } from '../../../../test/settings-utils';
import { clickMoreItem, expectNoA11yViolations, openMore } from '../../../../test/utils';
import {
  B,
  BID,
  designation,
  employee,
  page,
  salaryMonthRow,
  salaryPayment,
  salarySummary,
} from './fixtures';
import { SalaryDetail } from './salary-detail';
import { SalaryForm } from './salary-form';
import { SalaryList } from './salary-list';
import { SalaryRun } from './salary-run';

const nav = vi.hoisted(() => ({ search: '', replace: vi.fn(), push: vi.fn(), back: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: nav.replace,
    push: nav.push,
    back: nav.back,
    prefetch: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => '/b/example-cement/salary-payments',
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
const ownerMe = meWith(OWNER_PERMISSIONS);
const managerMeP = meWith([...MANAGER_PERMISSIONS, 'change.request']);
const SLUG = 'example-cement';

const COMMON = {
  [`GET ${B}/salary-payments/methods`]: () => json(200, { items: ['cash', 'bank'] }),
  [`GET ${B}/salary-payments/summary`]: () => json(200, salarySummary()),
  [`GET ${B}/employees`]: () => json(200, page([employee()])),
  [`GET ${B}/employee-designations`]: () => json(200, { items: [designation()] }),
  [`GET ${B}/payment-accounts`]: () => json(200, { items: [], channels: [] }),
};

describe('<SalaryList>', () => {
  it('shows the month at a glance and every payment', async () => {
    mockApi({
      ...COMMON,
      [`GET ${B}/salary-payments`]: () => json(200, page([salaryPayment()])),
    });
    const { container } = renderInBusiness(<SalaryList slug={SLUG} businessId={BID} />, {
      me: ownerMe,
    });

    expect(await screen.findByText('SAL-0001')).toBeInTheDocument();
    expect(screen.getAllByText('Karim Mia').length).toBeGreaterThan(0);
    // Paid, agreed and still-to-pay all come from the API's own summary.
    expect(await screen.findByText('৳88,000')).toBeInTheDocument();
    expect(screen.getByText('৳38,000')).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('offers the monthly run and a new payment only with salary.payment.create', async () => {
    mockApi({
      ...COMMON,
      [`GET ${B}/salary-payments`]: () => json(200, page([salaryPayment()])),
    });
    renderInBusiness(<SalaryList slug={SLUG} businessId={BID} />, {
      me: meWith(['salary.payment.view']),
    });
    expect(await screen.findByText('SAL-0001')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /run this month/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /pay a salary/i })).not.toBeInTheDocument();
  });

  it('keeps a cancelled payment on the list, marked', async () => {
    mockApi({
      ...COMMON,
      [`GET ${B}/salary-payments`]: () =>
        json(200, page([salaryPayment({ status: 'void', voidReason: 'Paid twice by mistake' })])),
    });
    renderInBusiness(<SalaryList slug={SLUG} businessId={BID} />, { me: ownerMe });
    expect(await screen.findByText('SAL-0001')).toBeInTheDocument();
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
  });
});

describe('<SalaryForm>', () => {
  it('sends the amount typed, for the month chosen, with an Idempotency-Key', async () => {
    const { calls } = mockApi({
      ...COMMON,
      [`POST ${B}/salary-payments`]: () =>
        json(201, { created: true, payment: salaryPayment({ amount: '20000.00' }) }),
    });
    const user = userEvent.setup();
    renderInBusiness(<SalaryForm slug={SLUG} businessId={BID} />, { me: ownerMe });

    await user.selectOptions(await screen.findByLabelText(/employee/i), 'e1');
    await user.selectOptions(screen.getByLabelText(/method/i), 'cash');
    await user.type(screen.getByLabelText(/amount/i), '20000');
    await user.click(screen.getByRole('button', { name: /save/i }));

    const post = calls.find((c) => c.method === 'POST');
    expect(post?.body).toMatchObject({
      employeeId: 'e1',
      amount: '20000',
      method: 'cash',
    });
    // Part of a salary is allowed: the form never clamps to the agreed figure.
    expect(post?.headers.get('Idempotency-Key')).toBeTruthy();
    expect(nav.push).toHaveBeenCalledWith(
      expect.stringContaining('/salary-payments/sp1?saved=created'),
    );
  });

  it('shows the field error the API gives, under its own field', async () => {
    mockApi({
      ...COMMON,
      [`POST ${B}/salary-payments`]: () => apiError(400, 'AMOUNT_TOO_SMALL', 'amount'),
    });
    const user = userEvent.setup();
    renderInBusiness(<SalaryForm slug={SLUG} businessId={BID} />, { me: ownerMe });

    await user.selectOptions(await screen.findByLabelText(/employee/i), 'e1');
    await user.selectOptions(screen.getByLabelText(/method/i), 'cash');
    await user.type(screen.getByLabelText(/amount/i), '1');
    await user.click(screen.getByRole('button', { name: /save/i }));

    expect(await screen.findByText(/amount above zero/i)).toBeInTheDocument();
  });
});

describe('<SalaryRun>', () => {
  const RUN = {
    ...COMMON,
    [`GET ${B}/salary-payments/month`]: () =>
      json(200, {
        periodMonth: '2026-12',
        ...page([
          salaryMonthRow(),
          salaryMonthRow({
            employee: { ...salaryMonthRow().employee, id: 'e2', code: 'EMP-0002', name: 'Rahim' },
            agreedSalary: '38000.00',
            paidThisMonth: '10000.00',
            remaining: '28000.00',
            paymentCount: 1,
          }),
        ]),
      }),
  };

  it('lists everyone with what is agreed, paid and left', async () => {
    mockApi(RUN);
    const { container } = renderInBusiness(<SalaryRun slug={SLUG} businessId={BID} />, {
      me: ownerMe,
    });
    expect(await screen.findByText('Karim Mia')).toBeInTheDocument();
    expect(screen.getByText('Rahim')).toBeInTheDocument();
    expect(screen.getByText('৳28,000')).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('pays the chosen people in one request, each at its own amount', async () => {
    const { calls } = mockApi({
      ...RUN,
      [`POST ${B}/salary-payments/batch`]: () =>
        json(201, { created: 2, payments: [salaryPayment()] }),
    });
    const user = userEvent.setup();
    renderInBusiness(<SalaryRun slug={SLUG} businessId={BID} />, { me: ownerMe });

    await user.click(await screen.findByRole('button', { name: /choose everyone/i }));
    await user.selectOptions(screen.getByLabelText(/method/i), 'cash');
    // The second person's amount is lowered by hand: one role, different pay, different months.
    const amount = screen.getByLabelText('Amount for Rahim');
    await user.clear(amount);
    await user.type(amount, '5000');
    await user.click(screen.getByRole('button', { name: /pay the 2 chosen/i }));
    await user.click(screen.getByRole('button', { name: /^save$/i }));

    const post = calls.find((c) => c.path.endsWith('/salary-payments/batch'));
    expect(post?.body).toMatchObject({
      periodMonth: '2026-12',
      items: [
        { employeeId: 'e1', amount: '50000.00' },
        { employeeId: 'e2', amount: '5000' },
      ],
    });
    expect(post?.headers.get('Idempotency-Key')).toBeTruthy();
  });

  it('will not open the confirm box, or send, without a method', async () => {
    const { calls } = mockApi(RUN);
    const user = userEvent.setup();
    renderInBusiness(<SalaryRun slug={SLUG} businessId={BID} />, { me: ownerMe });

    await user.click(await screen.findByRole('button', { name: /choose everyone/i }));
    await user.click(screen.getByRole('button', { name: /pay the 2 chosen/i }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
  });
});

describe('<SalaryDetail>', () => {
  it('cancels a payment with a reason, and says the cash book moves with it', async () => {
    const { calls } = mockApi({
      ...COMMON,
      [`GET ${B}/salary-payments/sp1`]: () => json(200, salaryPayment()),
      [`POST ${B}/salary-payments/sp1/void`]: () => json(200, { ok: true }),
    });
    const user = userEvent.setup();
    renderInBusiness(<SalaryDetail slug={SLUG} businessId={BID} id="sp1" />, { me: ownerMe });

    expect((await screen.findAllByText('SAL-0001')).length).toBeGreaterThan(0);
    await openMore();
    await clickMoreItem(/cancel this payment/i);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/cash book/i)).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(/reason/i), 'Paid twice by mistake');
    await user.click(within(dialog).getByRole('button', { name: /cancel this payment/i }));

    const post = calls.find((c) => c.path.endsWith('/void'));
    expect(post?.body).toEqual({ reason: 'Paid twice by mistake' });
  });

  it('has no cancel button without salary.payment.void, and offers a request instead', async () => {
    mockApi({
      ...COMMON,
      [`GET ${B}/salary-payments/sp1`]: () => json(200, salaryPayment()),
    });
    renderInBusiness(<SalaryDetail slug={SLUG} businessId={BID} id="sp1" />, { me: managerMeP });

    expect((await screen.findAllByText('SAL-0001')).length).toBeGreaterThan(0);
    await openMore();
    expect(screen.queryByRole('button', { name: /cancel this payment/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /request/i })).toBeInTheDocument();
  });

  it('shows why a cancelled payment was cancelled', async () => {
    mockApi({
      ...COMMON,
      [`GET ${B}/salary-payments/sp1`]: () =>
        json(
          200,
          salaryPayment({
            status: 'void',
            voidReason: 'Paid twice by mistake',
            voidedAt: '2026-12-29T08:00:00.000Z',
            voidedBy: { id: 'u1', name: 'Owner' },
          }),
        ),
    });
    renderInBusiness(<SalaryDetail slug={SLUG} businessId={BID} id="sp1" />, { me: ownerMe });
    expect(await screen.findByText('Paid twice by mistake')).toBeInTheDocument();
  });
});
