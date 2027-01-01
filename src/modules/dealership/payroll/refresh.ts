/**
 * What a payroll change touches (docs/API.md §১৪-ছ). Kept out of `api.ts` (which is a client
 * module) so the manifest and the server can read the same lists.
 */
import { ACCOUNT_MONEY } from '../bank-accounts/keys';

/** A person's own record, and anything that counts people or their pay. */
export const EMPLOYEE_REFRESH = ['employees', 'employeeSummary'] as const;

/** A designation's name and status show on every employee row that uses it. */
export const DESIGNATION_REFRESH = ['employeeDesignations', 'employees'] as const;

/** Setting the agreed pay also writes a history row. */
export const SALARY_REFRESH = [
  'employees',
  'employeeSummary',
  'employeeSalaryHistory',
  'salaryMonth',
] as const;

/**
 * A salary payment is an expense as well: the cash book, the fund, the expense reports and the
 * balance sheet all move with it (docs/API.md §১৪-ছ), and so does the month's run screen.
 */
export const SALARY_PAYMENT_REFRESH = [
  'salaryPayments',
  'salarySummary',
  'salaryMonth',
  'salaryMonthly',
  'expenses',
  'cashBook',
  ...ACCOUNT_MONEY,
] as const;
