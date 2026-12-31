/**
 * Shapes of `/b/:slug/{employee-designations,employees}` (docs/API.md §১৪-ছ). Money is always a
 * string and nothing here is worked out in the browser: every figure comes from the API.
 */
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
