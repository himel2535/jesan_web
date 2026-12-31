/**
 * What a payroll change touches (docs/API.md §১৪-ছ). Kept out of `api.ts` (which is a client
 * module) so the manifest and the server can read the same lists.
 */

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
