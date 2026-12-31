/**
 * Shapes of `/b/:slug/{employee-designations,employees}` (docs/API.md §১৪-ছ). Money is always a
 * string and nothing here is worked out in the browser: every figure comes from the API.
 */
import type { AccountRef } from '../bank-accounts/types';
import type { NamedRef } from '../purchases/types';

export type { NamedRef };

export interface Designation {
  id: string;
  nameEn: string;
  nameBn: string;
  sortOrder: number;
  isActive: boolean;
  /** Active employees with this designation; the API counts them. */
  employeeCount: number;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export type DesignationInput = { nameEn?: string; nameBn?: string; sortOrder?: number };
export type DesignationPatch = DesignationInput & { isActive?: boolean; reason?: string };

export interface DesignationRef {
  id: string;
  nameEn: string;
  nameBn: string;
}

export interface Employee {
  id: string;
  code: string;
  name: string;
  phone: string | null;
  designation: DesignationRef;
  /** Set only for the few people who also log in; most employees are not users. */
  user: NamedRef | null;
  /**
   * The agreed pay a month. Absent — not null — when the reader lacks
   * `employee.salary.view`: the API leaves the field out entirely.
   */
  monthlySalary?: string;
  joiningDate: string;
  isActive: boolean;
  inactiveReason: string | null;
  inactiveAt: string | null;
  address: string | null;
  nid: string | null;
  note: string | null;
  version: number;
  createdBy: NamedRef;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeSummary {
  activeCount: number;
  inactiveCount: number;
  /** Absent without `employee.salary.view`, like every other money field. */
  monthlySalaryTotal?: string;
}

/** One line of the salary history: what it became, what it was, from when and why. */
export interface SalaryChange {
  id: string;
  effectiveFrom: string;
  previousAmount: string | null;
  amount: string;
  reason: string | null;
  createdBy: NamedRef;
  createdAt: string;
}

export interface EmployeeInput {
  name: string;
  designationId: string;
  phone?: string;
  monthlySalary?: string;
  joiningDate?: string;
  address?: string;
  nid?: string;
  note?: string;
  userId?: string | null;
}

/** Only the contact details a `PATCH` may change; pay and status have their own endpoints. */
export type EmployeePatch = {
  name?: string;
  phone?: string | null;
  designationId?: string;
  address?: string | null;
  nid?: string | null;
  note?: string | null;
  userId?: string | null;
};

export interface SetSalaryInput {
  monthlySalary: string;
  reason: string;
  effectiveFrom?: string;
}

export interface EmployeeFilters {
  search?: string;
  designationId?: string;
  active: 'true' | 'false' | 'all';
  sort?: 'newest' | 'name';
  page: number;
}

/** What the API's DTOs allow, so a form never sends something it will refuse. */
export const LIMITS = {
  name: 120,
  designationName: 80,
  phone: 20,
  address: 255,
  nid: 30,
  note: 500,
  reason: 500,
} as const;

/** `b/:slug/salary-payments` (docs/API.md §১৪-ছ). Every amount is a string from the API. */
export interface EmployeeRef {
  id: string;
  code: string;
  name: string;
  designation: DesignationRef;
}

export interface SalaryPayment {
  id: string;
  code: string;
  employee: EmployeeRef;
  /** Which month's pay this is (`YYYY-MM`), not the month it was handed over. */
  periodMonth: string;
  paymentDate: string;
  method: string;
  account: AccountRef | null;
  amount: string;
  /** What was agreed when it was paid, kept on the row so an old month never shifts. */
  agreedSalary: string;
  note: string | null;
  status: 'active' | 'void';
  version: number;
  expenseId: string;
  createdBy: NamedRef;
  createdAt: string;
  voidedAt: string | null;
  voidReason: string | null;
  voidedBy: NamedRef | null;
  updatedAt: string;
}

export interface SalarySummary {
  periodMonth?: string;
  totalPaid: string;
  paymentCount: number;
  employeeCount: number;
  totalAgreed: string;
  /** Never negative: paying above the agreed figure is not a debt. */
  totalRemaining: string;
}

/** One person's line on the monthly run screen. */
export interface SalaryMonthRow {
  employee: EmployeeRef;
  agreedSalary: string;
  paidThisMonth: string;
  remaining: string;
  paymentCount: number;
}

export interface SalaryMonth {
  periodMonth: string;
  items: SalaryMonthRow[];
  page: number;
  pageSize: number;
  total: number;
}

export interface SalaryMonthly {
  year?: number;
  fiscalYear?: number;
  months: { month: string; totalAmount: string; paymentCount: number }[];
  totalAmount: string;
}

export interface SalaryPaymentInput {
  employeeId: string;
  periodMonth: string;
  amount: string;
  method: string;
  accountId?: string;
  paymentDate?: string;
  note?: string;
}

export interface SalaryBatchItem {
  employeeId: string;
  amount: string;
  method?: string;
  accountId?: string;
  note?: string;
}

export interface SalaryBatchInput {
  periodMonth: string;
  method: string;
  accountId?: string;
  paymentDate?: string;
  items: SalaryBatchItem[];
}

export interface SalaryPaymentFilters {
  employeeId?: string;
  periodMonth?: string;
  method?: string;
  status?: 'active' | 'void' | 'all';
  from?: string;
  to?: string;
  page: number;
}

/** At most this many people in one monthly run (the API refuses more). */
export const SALARY_BATCH_LIMIT = 100;
