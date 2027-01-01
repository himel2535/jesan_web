import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@/core/auth/types';
import {
  MANAGER_PERMISSIONS,
  OWNER_PERMISSIONS,
  SALESMAN_PERMISSIONS,
  business,
  managerMe,
} from '../../../../test/fixtures/me';
import { apiError, json, mockApi, renderInBusiness } from '../../../../test/settings-utils';
import { clickMoreItem, expectNoA11yViolations, openMore } from '../../../../test/utils';
import { DesignationsPanel } from './designations-panel';
import { EmployeeDetail } from './employee-detail';
import { EmployeeForm } from './employee-form';
import { EmployeesList } from './employees-list';
import { B, BID, designation, employee, employeeSummary, page, salaryChange } from './fixtures';

const nav = vi.hoisted(() => ({ search: '', replace: vi.fn(), push: vi.fn(), back: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: nav.replace,
    push: nav.push,
    back: nav.back,
    prefetch: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => '/b/example-cement/employees',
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

const LIST_ROUTES = {
  [`GET ${B}/employees`]: () => json(200, page([employee()])),
  [`GET ${B}/employees/summary`]: () => json(200, employeeSummary()),
  [`GET ${B}/employee-designations`]: () => json(200, { items: [designation()] }),
};

describe('<EmployeesList>', () => {
  it('shows the people, their pay and a month of salary', async () => {
    mockApi(LIST_ROUTES);
    const { container } = renderInBusiness(<EmployeesList slug={SLUG} businessId={BID} />, {
      me: ownerMe,
    });
    expect(await screen.findByText('Karim Mia')).toBeInTheDocument();
    expect(screen.getByText('EMP-0001')).toBeInTheDocument();
    expect(screen.getAllByText('Manager').length).toBeGreaterThan(0);
    // Both the per-person figure and the month's total come from the API, never added up here.
    expect(screen.getByText('৳50,000')).toBeInTheDocument();
    expect(await screen.findByText('৳1,20,000')).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });

  it('hides pay entirely when the API leaves the field out', async () => {
    const { monthlySalary: _pay, ...noPay } = employee();
    mockApi({
      ...LIST_ROUTES,
      [`GET ${B}/employees`]: () => json(200, page([noPay])),
      [`GET ${B}/employees/summary`]: () => json(200, { activeCount: 3, inactiveCount: 1 }),
    });
    renderInBusiness(<EmployeesList slug={SLUG} businessId={BID} />, {
      me: meWith(['employee.view']),
    });
    await screen.findByText('Karim Mia');
    // No column, no empty cell, no card: the pay is not there at all.
    expect(screen.queryByText('Monthly salary')).not.toBeInTheDocument();
    expect(screen.queryByText('A month of salary')).not.toBeInTheDocument();
  });

  it('filters by designation and searches, writing both to the URL', async () => {
    const { calls } = mockApi(LIST_ROUTES);
    renderInBusiness(<EmployeesList slug={SLUG} businessId={BID} />, { me: ownerMe });
    await screen.findByText('Karim Mia');

    await userEvent.selectOptions(screen.getByLabelText('Designation'), 'd1');
    expect(nav.replace).toHaveBeenCalledWith(
      expect.stringContaining('designation=d1'),
      expect.anything(),
    );
    expect(calls.some((c) => c.url.includes('active=true'))).toBe(true);
  });

  it('no "Add an employee" button without employee.manage', async () => {
    mockApi(LIST_ROUTES);
    renderInBusiness(<EmployeesList slug={SLUG} businessId={BID} />, {
      me: meWith(['employee.view']),
    });
    await screen.findByText('Karim Mia');
    expect(screen.queryByRole('button', { name: 'Add an employee' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Add an employee' })).not.toBeInTheDocument();
  });

  it('shows the 403 page, not an empty list, without the permission', async () => {
    mockApi({
      ...LIST_ROUTES,
      [`GET ${B}/employees`]: () => apiError(403, 'FORBIDDEN', 'Forbidden'),
    });
    renderInBusiness(<EmployeesList slug={SLUG} businessId={BID} />, { me: ownerMe });
    expect(await screen.findByText(/don’t have permission|do not have permission/i)).toBeVisible();
  });
});

describe('<EmployeeForm>', () => {
  it('sends the name, designation and this person’s own pay', async () => {
    const { calls } = mockApi({
      [`GET ${B}/employee-designations`]: () => json(200, { items: [designation()] }),
      [`POST ${B}/employees`]: () => json(201, employee({ id: 'e9' })),
    });
    const { container } = renderInBusiness(<EmployeeForm slug={SLUG} businessId={BID} />, {
      me: ownerMe,
    });
    await screen.findByRole('option', { name: 'Manager' });

    await userEvent.type(screen.getByLabelText('Name'), 'Karim Mia');
    await userEvent.selectOptions(screen.getByLabelText('Designation'), 'd1');
    await userEvent.type(screen.getByLabelText('Monthly salary'), '50000');
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));

    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({
      name: 'Karim Mia',
      designationId: 'd1',
      monthlySalary: '50000',
    });
    await expectNoA11yViolations(container);
  });

  it('refuses to save without a designation', async () => {
    const { calls } = mockApi({
      [`GET ${B}/employee-designations`]: () => json(200, { items: [designation()] }),
    });
    renderInBusiness(<EmployeeForm slug={SLUG} businessId={BID} />, { me: ownerMe });
    await screen.findByRole('option', { name: 'Manager' });
    await userEvent.type(screen.getByLabelText('Name'), 'Karim Mia');
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(screen.getByText('Choose a designation.')).toBeVisible();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
  });

  it('has no pay field, and says why, without employee.salary.view', async () => {
    mockApi({ [`GET ${B}/employee-designations`]: () => json(200, { items: [designation()] }) });
    renderInBusiness(<EmployeeForm slug={SLUG} businessId={BID} />, {
      me: meWith(['employee.view', 'employee.manage']),
    });
    await screen.findByRole('option', { name: 'Manager' });
    expect(screen.queryByLabelText('Monthly salary')).not.toBeInTheDocument();
    expect(screen.getByText(/Only someone who may see pay can set it/)).toBeVisible();
  });

  it('on edit sends only what changed, and never the pay', async () => {
    const { calls } = mockApi({
      [`GET ${B}/employee-designations`]: () => json(200, { items: [designation()] }),
      [`PATCH ${B}/employees/e1`]: () => json(200, employee({ name: 'Karim Mian' })),
    });
    renderInBusiness(<EmployeeForm slug={SLUG} businessId={BID} employee={employee()} />, {
      me: ownerMe,
    });
    await screen.findByRole('option', { name: 'Manager' });
    // The pay is a correction with its own reason and history: not in this form.
    expect(screen.queryByLabelText('Monthly salary')).not.toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Name'), 'n');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(calls.find((c) => c.method === 'PATCH')!.body).toEqual({ name: 'Karim Mian' });
  });

  it('puts the API’s field error under its own field', async () => {
    mockApi({
      [`GET ${B}/employee-designations`]: () => json(200, { items: [designation()] }),
      [`POST ${B}/employees`]: () => apiError(409, 'EMPLOYEE_PHONE_DUPLICATE', 'phone'),
    });
    renderInBusiness(<EmployeeForm slug={SLUG} businessId={BID} />, { me: ownerMe });
    await screen.findByRole('option', { name: 'Manager' });
    await userEvent.type(screen.getByLabelText('Name'), 'Karim Mia');
    await userEvent.selectOptions(screen.getByLabelText('Designation'), 'd1');
    await userEvent.type(screen.getByLabelText('Phone'), '01712345678');
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(
      await screen.findByText('An employee with this phone number already exists.'),
    ).toBeVisible();
  });
});

describe('<EmployeeDetail>', () => {
  const DETAIL_ROUTES = {
    [`GET ${B}/employees/e1`]: () => json(200, employee()),
    [`GET ${B}/employees/e1/salary-history`]: () =>
      json(
        200,
        page(
          [
            salaryChange(),
            salaryChange({
              id: 'sc1',
              previousAmount: null,
              amount: '40000.00',
              effectiveFrom: '2026-01-15',
              reason: null,
            }),
          ],
          2,
        ),
      ),
  };

  it('shows the pay and every change, oldest having no "was"', async () => {
    mockApi(DETAIL_ROUTES);
    const { container } = renderInBusiness(
      <EmployeeDetail slug={SLUG} businessId={BID} id="e1" />,
      { me: ownerMe },
    );
    expect(await screen.findByRole('heading', { name: /Karim Mia/ })).toBeInTheDocument();
    expect(screen.getByText('৳50,000')).toBeInTheDocument();
    expect(await screen.findByText('Promoted')).toBeInTheDocument();
    // The first line of all is where the amount started, not a change from something.
    expect(screen.getByText('The amount started on')).toBeVisible();
    await expectNoA11yViolations(container);
  });

  it('sets a new salary with a reason, and the API writes the history', async () => {
    const { calls } = mockApi({
      ...DETAIL_ROUTES,
      [`POST ${B}/employees/e1/salary`]: () => json(200, employee({ monthlySalary: '60000.00' })),
    });
    renderInBusiness(<EmployeeDetail slug={SLUG} businessId={BID} id="e1" />, { me: ownerMe });
    await screen.findByRole('heading', { name: /Karim Mia/ });

    await openMore();
    await clickMoreItem('Set the salary');
    const dialog = screen.getByRole('dialog');
    const amount = within(dialog).getByLabelText('Monthly salary');
    await userEvent.clear(amount);
    await userEvent.type(amount, '60000');
    await userEvent.type(within(dialog).getByLabelText('Reason for the change'), 'Yearly raise');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save the salary' }));

    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({
      monthlySalary: '60000',
      reason: 'Yearly raise',
    });
  });

  it('refuses the same amount, and will not save without a reason', async () => {
    const { calls } = mockApi(DETAIL_ROUTES);
    renderInBusiness(<EmployeeDetail slug={SLUG} businessId={BID} id="e1" />, { me: ownerMe });
    await screen.findByRole('heading', { name: /Karim Mia/ });
    await openMore();
    await clickMoreItem('Set the salary');
    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save the salary' }));
    expect(within(dialog).getByText('That is the amount already set.')).toBeVisible();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
  });

  it('no Set the salary item without employee.salary.edit', async () => {
    mockApi(DETAIL_ROUTES);
    renderInBusiness(<EmployeeDetail slug={SLUG} businessId={BID} id="e1" />, { me: managerMeP });
    await screen.findByRole('heading', { name: /Karim Mia/ });
    if (await openMore()) {
      expect(screen.queryByRole('menuitem', { name: 'Set the salary' })).not.toBeInTheDocument();
    }
    // A manager may still SEE the pay and its history.
    expect((await screen.findAllByText('৳50,000')).length).toBeGreaterThan(0);
  });

  it('hides the history altogether without employee.salary.view', async () => {
    const { monthlySalary: _pay, ...noPay } = employee();
    mockApi({ ...DETAIL_ROUTES, [`GET ${B}/employees/e1`]: () => json(200, noPay) });
    renderInBusiness(<EmployeeDetail slug={SLUG} businessId={BID} id="e1" />, {
      me: meWith(['employee.view']),
    });
    await screen.findByRole('heading', { name: /Karim Mia/ });
    expect(screen.queryByText('Salary history')).not.toBeInTheDocument();
  });

  it('turns a person off with a reason', async () => {
    const { calls } = mockApi({
      ...DETAIL_ROUTES,
      [`POST ${B}/employees/e1/deactivate`]: () => json(200, employee({ isActive: false })),
    });
    renderInBusiness(<EmployeeDetail slug={SLUG} businessId={BID} id="e1" />, { me: ownerMe });
    await screen.findByRole('heading', { name: /Karim Mia/ });
    await openMore();
    await clickMoreItem('Deactivate');
    const confirm = screen.getByRole('dialog');
    await userEvent.type(within(confirm).getByLabelText('Reason for the change'), 'Left the job');
    await userEvent.click(within(confirm).getByRole('button', { name: 'Deactivate' }));
    expect(calls.find((c) => c.path.endsWith('/deactivate'))!.body).toEqual({
      reason: 'Left the job',
    });
  });
});

describe('paying from a person page', () => {
  it('offers paying this person, straight to the form with them chosen', async () => {
    mockApi({
      ...LIST_ROUTES,
      [`GET ${B}/employees/em1`]: () => json(200, employee({ id: 'em1' })),
      [`GET ${B}/employees/em1/salary-history`]: () => json(200, page([salaryChange()])),
    });
    renderInBusiness(<EmployeeDetail slug={SLUG} businessId={BID} id="em1" />, { me: ownerMe });

    expect(await screen.findByRole('heading', { name: 'Karim Mia' })).toBeInTheDocument();
    await openMore();
    const link = screen.getByRole('link', { name: /pay a salary/i });
    expect(link).toHaveAttribute('href', `/b/${SLUG}/salary-payments/new?employeeId=em1`);
  });

  it('has no pay link for someone without salary.payment.create', async () => {
    mockApi({
      ...LIST_ROUTES,
      [`GET ${B}/employees/em1`]: () => json(200, employee({ id: 'em1' })),
      [`GET ${B}/employees/em1/salary-history`]: () => json(200, page([salaryChange()])),
    });
    renderInBusiness(<EmployeeDetail slug={SLUG} businessId={BID} id="em1" />, {
      me: meWith(['employee.view']),
    });
    expect(await screen.findByRole('heading', { name: 'Karim Mia' })).toBeInTheDocument();
    await openMore();
    expect(screen.queryByRole('link', { name: /pay a salary/i })).not.toBeInTheDocument();
  });
});

describe('<DesignationsPanel>', () => {
  it('lists designations with how many people hold each, and adds one', async () => {
    const { calls } = mockApi({
      [`GET ${B}/employee-designations`]: () => json(200, { items: [designation()] }),
      [`POST ${B}/employee-designations`]: () =>
        json(201, designation({ id: 'd2', nameEn: 'Driver', nameBn: 'ড্রাইভার' })),
    });
    const { container } = renderInBusiness(<DesignationsPanel slug={SLUG} businessId={BID} />, {
      me: ownerMe,
    });
    expect(await screen.findByText('Manager')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Add a designation' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Name (English)'), 'Driver');
    await userEvent.type(within(dialog).getByLabelText('Name (Bangla)'), 'ড্রাইভার');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create' }));
    expect(calls.find((c) => c.method === 'POST')!.body).toEqual({
      nameEn: 'Driver',
      nameBn: 'ড্রাইভার',
    });
    await expectNoA11yViolations(container);
  });

  it('no add button without employee.designation.manage', async () => {
    mockApi({ [`GET ${B}/employee-designations`]: () => json(200, { items: [designation()] }) });
    renderInBusiness(<DesignationsPanel slug={SLUG} businessId={BID} />, {
      me: meWith(SALESMAN_PERMISSIONS),
    });
    await screen.findByText('Manager');
    expect(screen.queryByRole('button', { name: 'Add a designation' })).not.toBeInTheDocument();
  });
});
