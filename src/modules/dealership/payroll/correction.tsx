'use client';

import type { RequestTarget } from '@/core/approvals/request-dialog';
import { useCan } from '@/core/auth/can';
import { useNameOf } from '../master-data/shared/display';
import type { Designation, Employee, SalaryPayment } from './types';

/**
 * What a user may ASK to change (docs/API.md §১৪-ছ): only with `change.request`, only fields the
 * API actually sent, and only what they cannot change directly. Someone who holds the direct
 * permission gets null — no request button at all, because they just do it.
 */
function finish(
  canRequest: boolean,
  target: Omit<RequestTarget, 'status'> & { status?: RequestTarget['status'] },
): RequestTarget | null {
  if (!canRequest || (target.fields.length === 0 && !target.status)) return null;
  return target;
}

/** One hook for a list: the rows share the permissions, only the person changes. */
export function useEmployeeRequestTarget(): (e: Employee) => RequestTarget | null {
  const canRequest = useCan('change.request');
  const canSeeSalary = useCan('employee.salary.view');
  const canEditSalary = useCan('employee.salary.edit');
  const canDeactivate = useCan('employee.deactivate');
  return (e) =>
    finish(canRequest, {
      entityType: 'employee',
      entityId: e.id,
      name: e.name,
      // The pay can be asked about only by someone who may see it but not set it.
      fields:
        canSeeSalary && !canEditSalary && e.monthlySalary !== undefined
          ? [{ key: 'monthlySalary', type: 'money' as const, current: e.monthlySalary }]
          : [],
      status: canDeactivate ? undefined : { currentlyActive: e.isActive },
    });
}

/** A designation has no money: only turning it off can be asked for. */
export function useDesignationRequestTarget(): (d: Designation) => RequestTarget | null {
  const nameOf = useNameOf();
  const canRequest = useCan('change.request');
  const canDeactivate = useCan('employee.deactivate');
  return (d) =>
    canDeactivate
      ? null
      : finish(canRequest, {
          entityType: 'employee_designation',
          entityId: d.id,
          name: nameOf(d),
          fields: [],
          status: { currentlyActive: d.isActive },
        });
}

/**
 * A salary payment someone may ask to correct or cancel: only with `change.request` and without
 * the direct permission. The fields are exactly the ones the API's handler accepts.
 */
export function useSalaryPaymentRequestTarget(p: SalaryPayment): RequestTarget | null {
  const canRequest = useCan('change.request');
  const canEdit = useCan('salary.payment.edit');
  const canVoid = useCan('salary.payment.void');
  if (!canRequest || p.status === 'void') return null;
  const fields = canEdit
    ? []
    : [
        { key: 'amount', type: 'money' as const, current: p.amount },
        { key: 'paymentDate', type: 'date' as const, current: p.paymentDate },
        { key: 'note', type: 'text' as const, current: p.note ?? '' },
      ];
  if (fields.length === 0 && canVoid) return null;
  return {
    entityType: 'salary_payment',
    entityId: p.id,
    name: p.code,
    fields,
    ...(canVoid ? {} : { voidable: true }),
  };
}
