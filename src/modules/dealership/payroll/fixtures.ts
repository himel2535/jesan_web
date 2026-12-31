/** Test fixtures for the employee and payroll pages. No real business's data lives here. */
import type { Designation, Employee, EmployeeSummary, SalaryChange } from './types';

export const B = '/b/example-cement';
export const BID = 'b1';

export const designationRef = { id: 'd1', nameEn: 'Manager', nameBn: 'ম্যানেজার' };

export const designation = (overrides: Partial<Designation> = {}): Designation => ({
  id: 'd1',
  nameEn: 'Manager',
  nameBn: 'ম্যানেজার',
  sortOrder: 1,
  isActive: true,
  employeeCount: 2,
  version: 1,
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
  ...overrides,
});

export const employee = (overrides: Partial<Employee> = {}): Employee => ({
  id: 'e1',
  code: 'EMP-0001',
  name: 'Karim Mia',
  phone: '+8801712345678',
  designation: designationRef,
  user: null,
  monthlySalary: '50000.00',
  joiningDate: '2026-01-15',
  isActive: true,
  inactiveReason: null,
  inactiveAt: null,
  address: null,
  nid: null,
  note: null,
  version: 1,
  createdBy: { id: 'u1', name: 'Owner' },
  createdAt: '2026-12-01T08:00:00.000Z',
  updatedAt: '2026-12-01T08:00:00.000Z',
  ...overrides,
});

export const employeeSummary = (overrides: Partial<EmployeeSummary> = {}): EmployeeSummary => ({
  activeCount: 3,
  inactiveCount: 1,
  monthlySalaryTotal: '120000.00',
  ...overrides,
});

export const salaryChange = (overrides: Partial<SalaryChange> = {}): SalaryChange => ({
  id: 'sc2',
  effectiveFrom: '2026-12-01',
  previousAmount: '40000.00',
  amount: '50000.00',
  reason: 'Promoted',
  createdBy: { id: 'u1', name: 'Owner' },
  createdAt: '2026-12-01T08:00:00.000Z',
  ...overrides,
});

/** One page of a list, as every paged endpoint answers. */
export const page = <T>(items: T[], total = items.length) => ({
  items,
  page: 1,
  pageSize: 10,
  total,
});
