'use client';

import { Landmark, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { useErrorMessage } from '@/core/api/field-errors';
import { newIdempotencyKey } from '@/core/approvals/api';
import { useCan } from '@/core/auth/can';
import { businessToday } from '@/core/i18n/format';
import { MONEY_PATTERN, cleanMoneyInput, sameMoney } from '@/core/lib/money';
import { Button } from '@/core/ui/button';
import { FormActions, FormCard, FormPanel, FormSection } from '@/core/ui/form-layout';
import { CardList, MobileCard } from '@/core/ui/mobile-card';
import { Pagination } from '@/core/ui/pagination';
import { parsePageParam } from '@/core/ui/pagination-logic';
import { DetailSkeleton, FormSkeleton, ListSkeleton } from '@/core/ui/skeleton';
import { Field, describedBy, inputClass } from '@/core/ui/text-field';
import { AccountField, useAccountChoice } from '../bank-accounts/account-field';
import { useFundMethods } from '../capital/api';
import { StatusText, buttonLink, useBusinessDay, useMethodLabel } from '../capital/shared';
import { VoidDialog } from '../capital/void-dialog';
import { Money } from '../master-data/shared/display';
import { DetailsLink } from '../master-data/shared/row-actions';
import { MoneyInput, TextInput } from '../master-data/shared/fields';
import { FormError, ListEmpty, LoadError } from '../master-data/shared/states';
import { useCreateLoan, useLoan, useLoans, useRepayLoan, useVoidLoan } from './api';
import { LOAN_LIMITS, type LoanDetail, type LoanInput, type RepaymentInput } from './types';
import { VoucherLink } from '../vouchers/voucher-link';

type Errors = Record<string, string | undefined>;

const basePath = (slug: string) => `/b/${encodeURIComponent(slug)}/balance-sheet/loans`;

const cardClass = 'rounded-card border border-border bg-surface p-2';

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-fg-muted">{label}</dt>
      <dd className="font-semibold">
        <Money value={value} />
      </dd>
    </div>
  );
}

/** Loans from a bank or a person outside the owner's businesses, newest first. */
export function LoansList({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.balanceSheet.loans');
  const day = useBusinessDay();
  const canManage = useCan('capital.manage');
  const page = parsePageParam(useSearchParams().get('page'));
  const query = useLoans(slug, businessId, page);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <Link href={`/b/${encodeURIComponent(slug)}/balance-sheet`} className="text-sm underline">
          {t('back')}
        </Link>
        {canManage ? (
          <Link href={`${basePath(slug)}/new`} prefetch={false} className={buttonLink}>
            <Plus aria-hidden className="size-4" />
            {t('new')}
          </Link>
        ) : null}
      </div>
      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <ListEmpty
          filtered={false}
          icon={Landmark}
          title={t('emptyTitle')}
          description={t('emptyDescription')}
          onClear={() => undefined}
        />
      ) : (
        <>
          <p className="text-sm font-medium">
            {t('totalOutstanding')}: <Money value={query.data.totalOutstanding} />
          </p>
          <CardList>
            {query.data.items.map((loan) => (
              <MobileCard
                key={loan.id}
                href={`${basePath(slug)}/${loan.id}`}
                title={loan.lenderName}
                meta={`${loan.code} · ${day(loan.entryDate)}`}
                badge={<StatusText status={loan.status} />}
                facts={[
                  {
                    label: t('outstanding'),
                    value: <Money value={loan.outstanding} />,
                    emphasis: true,
                  },
                  { label: t('amount'), value: <Money value={loan.amount} /> },
                  { label: t('repaid'), value: <Money value={loan.repaid} /> },
                  { label: t('interestPaid'), value: <Money value={loan.interestPaid} /> },
                ]}
                actions={
                  <DetailsLink
                    href={`${basePath(slug)}/${loan.id}`}
                    name={loan.lenderName}
                    variant="link"
                  />
                }
              />
            ))}
          </CardList>
          <Pagination totalItems={query.data.total} pageSize={query.data.pageSize} />
        </>
      )}
    </div>
  );
}

/** The date, method and account fields a loan and a repayment share. */
function usePaymentFields(slug: string, businessId: string) {
  const today = useMemo(() => businessToday(), []);
  const methods = useFundMethods(slug, businessId);
  const [date, setDate] = useState(today);
  const [method, setMethod] = useState('');
  const chosenMethod = method || methods.data[0] || '';
  const account = useAccountChoice(slug, businessId, chosenMethod);
  return { today, methods, date, setDate, chosenMethod, setMethod, account };
}

function PaymentFields({
  id,
  fields,
  errors,
}: {
  id: string;
  fields: ReturnType<typeof usePaymentFields>;
  errors: Errors;
}) {
  const t = useTranslations('dealership.capital');
  const methodLabel = useMethodLabel();
  return (
    <>
      <Field id={`${id}-date`} label={t('common.date')} error={errors.entryDate}>
        <input
          id={`${id}-date`}
          type="date"
          max={fields.today}
          value={fields.date}
          onChange={(e) => fields.setDate(e.target.value)}
          aria-invalid={Boolean(errors.entryDate) || undefined}
          aria-describedby={describedBy(`${id}-date`, { error: Boolean(errors.entryDate) })}
          className={inputClass}
        />
      </Field>
      <Field id={`${id}-method`} label={t('common.method')} error={errors.method}>
        <select
          id={`${id}-method`}
          value={fields.chosenMethod}
          onChange={(e) => fields.setMethod(e.target.value)}
          aria-invalid={Boolean(errors.method) || undefined}
          aria-describedby={describedBy(`${id}-method`, { error: Boolean(errors.method) })}
          className={inputClass}
        >
          {fields.methods.data.map((m) => (
            <option key={m} value={m}>
              {methodLabel(m)}
            </option>
          ))}
        </select>
      </Field>
      <AccountField id={`${id}-account`} choice={fields.account} error={errors.accountId} />
    </>
  );
}

const isAmount = (value: string) => MONEY_PATTERN.test(value) && /[1-9]/.test(value);

export function LoanForm({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('dealership.balanceSheet.loans');
  const tc = useTranslations('dealership.common');
  const tk = useTranslations('dealership.capital');
  const ta = useTranslations('dealership.bankAccounts.field');
  const id = useId();
  const router = useRouter();
  const errorMessage = useErrorMessage();
  const fields = usePaymentFields(slug, businessId);
  const create = useCreateLoan(slug, businessId);
  const [idempotencyKey] = useState(newIdempotencyKey);
  const inFlight = useRef(false);
  const [lenderName, setLenderName] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;
    const clean = cleanMoneyInput(amount);
    const found: Errors = {};
    if (!lenderName.trim()) found.lenderName = tc('required');
    if (!isAmount(clean)) found.amount = tk('amountInvalid');
    if (!fields.chosenMethod) found.method = tk('methodRequired');
    if (fields.account.missing) found.accountId = ta('required');
    if (!fields.date) found.entryDate = tc('required');
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;
    const input: LoanInput = {
      lenderName: lenderName.trim(),
      method: fields.chosenMethod,
      amount: clean,
      entryDate: fields.date,
    };
    if (fields.account.accountId) input.accountId = fields.account.accountId;
    if (note.trim()) input.note = note.trim();
    inFlight.current = true;
    try {
      const saved = await create.mutateAsync({ input, idempotencyKey });
      router.push(`${basePath(slug)}/${saved.id}`);
    } catch (cause) {
      const split = errorMessage.split(cause, [
        'lenderName',
        'method',
        'accountId',
        'amount',
        'entryDate',
        'note',
      ]);
      setErrors(split.fields);
      setFormError(split.form);
      inFlight.current = false;
    }
  };

  if (fields.methods.isPending) return <FormSkeleton />;
  if (fields.methods.isError)
    return <LoadError error={fields.methods.error} onRetry={() => void fields.methods.refetch()} />;

  return (
    <FormCard onSubmit={onSubmit}>
      <FormError message={formError} />
      <FormPanel>
        <FormSection>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            <TextInput
              id={`${id}-lender`}
              label={t('lender')}
              value={lenderName}
              onChange={setLenderName}
              error={errors.lenderName}
              maxLength={LOAN_LIMITS.lenderName}
            />
            <MoneyInput
              id={`${id}-amount`}
              label={t('amount')}
              hint={tk('amountHint')}
              value={amount}
              onChange={setAmount}
              error={errors.amount}
              required
            />
            <PaymentFields id={id} fields={fields} errors={errors} />
            <TextInput
              id={`${id}-note`}
              label={tk('common.note')}
              value={note}
              onChange={setNote}
              error={errors.note}
              maxLength={LOAN_LIMITS.note}
            />
          </div>
        </FormSection>
      </FormPanel>
      <FormActions>
        <Button type="submit" size="lg" disabled={create.isPending} aria-busy={create.isPending}>
          {create.isPending ? tc('saving') : tc('save')}
        </Button>
        <Button variant="secondary" size="lg" onClick={() => router.back()}>
          {tc('cancel')}
        </Button>
      </FormActions>
    </FormCard>
  );
}

function RepaymentForm({
  slug,
  businessId,
  loanId,
  onSaved,
}: {
  slug: string;
  businessId: string;
  loanId: string;
  onSaved: () => void;
}) {
  const t = useTranslations('dealership.balanceSheet.loans');
  const tc = useTranslations('dealership.common');
  const tk = useTranslations('dealership.capital');
  const ta = useTranslations('dealership.bankAccounts.field');
  const id = useId();
  const errorMessage = useErrorMessage();
  const fields = usePaymentFields(slug, businessId);
  const repay = useRepayLoan(slug, businessId, loanId);
  const [idempotencyKey] = useState(newIdempotencyKey);
  const inFlight = useRef(false);
  const [principal, setPrincipal] = useState('');
  const [interest, setInterest] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;
    const paid = cleanMoneyInput(principal) || '0';
    const extra = cleanMoneyInput(interest) || '0';
    const found: Errors = {};
    if (!MONEY_PATTERN.test(paid)) found.principal = tk('amountInvalid');
    if (!MONEY_PATTERN.test(extra)) found.interest = tk('amountInvalid');
    if (!isAmount(paid) && !isAmount(extra)) found.principal = tk('amountInvalid');
    if (fields.account.missing) found.accountId = ta('required');
    if (!fields.date) found.entryDate = tc('required');
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;
    const input: RepaymentInput = {
      method: fields.chosenMethod,
      principal: paid,
      entryDate: fields.date,
    };
    if (isAmount(extra)) input.interest = extra;
    if (fields.account.accountId) input.accountId = fields.account.accountId;
    inFlight.current = true;
    try {
      await repay.mutateAsync({ input, idempotencyKey });
      onSaved();
    } catch (cause) {
      const split = errorMessage.split(cause, [
        'method',
        'accountId',
        'principal',
        'interest',
        'entryDate',
      ]);
      setErrors(split.fields);
      setFormError(split.form);
      inFlight.current = false;
    }
  };

  if (fields.methods.isPending) return <FormSkeleton />;

  return (
    <form onSubmit={onSubmit} className={`${cardClass} space-y-2.5`} noValidate>
      <h2 className="text-base font-semibold">{t('repayTitle')}</h2>
      <FormError message={formError} />
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <MoneyInput
          id={`${id}-principal`}
          label={t('principal')}
          hint={t('principalHint')}
          value={principal}
          onChange={setPrincipal}
          error={errors.principal}
        />
        <MoneyInput
          id={`${id}-interest`}
          label={t('interest')}
          hint={t('interestHint')}
          value={interest}
          onChange={setInterest}
          error={errors.interest}
        />
        <PaymentFields id={id} fields={fields} errors={errors} />
      </div>
      <Button type="submit" disabled={repay.isPending} aria-busy={repay.isPending}>
        {repay.isPending ? tc('saving') : t('repaySave')}
      </Button>
    </form>
  );
}

export function LoanDetailView({
  slug,
  businessId,
  id,
}: {
  slug: string;
  businessId: string;
  id: string;
}) {
  const query = useLoan(slug, businessId, id);
  if (query.isPending) return <DetailSkeleton />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  return <LoanRecord slug={slug} businessId={businessId} loan={query.data} />;
}

function LoanRecord({
  slug,
  businessId,
  loan,
}: {
  slug: string;
  businessId: string;
  loan: LoanDetail;
}) {
  const t = useTranslations('dealership.balanceSheet.loans');
  const day = useBusinessDay();
  const methodLabel = useMethodLabel();
  const canManage = useCan('capital.manage');
  const voidLoan = useVoidLoan(slug, businessId, loan.id);
  // `''` is the loan itself; an id is one of its repayments.
  const [voiding, setVoiding] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  // A new form (with a new idempotency key) after each saved repayment.
  const [formRound, setFormRound] = useState(0);
  const open = loan.status === 'active' && !sameMoney(loan.outstanding, '0');
  const hasRepayments = loan.repayments.some((r) => r.status === 'active');

  return (
    <div className="space-y-2">
      <Link href={basePath(slug)} className="text-sm underline">
        {t('backToList')}
      </Link>
      {done ? (
        <p role="status" className="text-sm font-medium text-success">
          {done}
        </p>
      ) : null}
      <section className={cardClass}>
        <div className="flex flex-wrap items-start justify-between gap-1.5">
          <div>
            <h2 className="text-lg font-semibold">{loan.lenderName}</h2>
            <p className="text-sm text-fg-muted">
              {loan.code} · {day(loan.entryDate)} · {methodLabel(loan.method, loan.account)}
            </p>
            {loan.note ? <p className="mt-1 text-sm">{loan.note}</p> : null}
          </div>
          <div className="flex items-center gap-2">
            <StatusText status={loan.status} />
            <VoucherLink slug={slug} path={`balance-sheet/loans/${loan.id}`} code={loan.code} />
          </div>
        </div>
        <dl className="mt-1.5 grid grid-cols-2 gap-1.5 text-sm sm:grid-cols-4">
          <Figure label={t('amount')} value={loan.amount} />
          <Figure label={t('repaid')} value={loan.repaid} />
          <Figure label={t('outstanding')} value={loan.outstanding} />
          <Figure label={t('interestPaid')} value={loan.interestPaid} />
        </dl>
        {canManage && loan.status === 'active' && !hasRepayments ? (
          <Button variant="secondary" className="mt-3" onClick={() => setVoiding('')}>
            {t('voidLoan')}
          </Button>
        ) : null}
      </section>

      {canManage && open ? (
        <RepaymentForm
          key={formRound}
          slug={slug}
          businessId={businessId}
          loanId={loan.id}
          onSaved={() => {
            setDone(t('repaid_saved'));
            setFormRound((round) => round + 1);
          }}
        />
      ) : null}

      {loan.repayments.length ? (
        <ul className="space-y-2">
          {loan.repayments.map((r) => (
            <li key={r.id} className={cardClass}>
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <p className="text-sm">
                  <span className="font-mono font-medium">{r.code}</span> · {day(r.entryDate)} ·{' '}
                  {methodLabel(r.method, r.account)}
                </p>
                <div className="flex items-center gap-2">
                  <StatusText status={r.status} />
                  <VoucherLink
                    slug={slug}
                    path={`balance-sheet/loans/${loan.id}/repayments/${r.id}`}
                    code={r.code}
                  />
                </div>
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-1.5 text-sm sm:grid-cols-4">
                <Figure label={t('principal')} value={r.principal} />
                <Figure label={t('interest')} value={r.interest} />
              </dl>
              {canManage && r.status === 'active' ? (
                <Button variant="secondary" className="mt-3" onClick={() => setVoiding(r.id)}>
                  {t('voidRepayment')}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {voiding !== null ? (
        <VoidDialog
          title={voiding ? t('voidRepayment') : t('voidLoan')}
          confirmLabel={t('voidConfirm')}
          doneMessage={t('voided')}
          pending={voidLoan.isPending}
          run={(reason) => voidLoan.mutateAsync({ repaymentId: voiding || undefined, reason })}
          onClose={() => setVoiding(null)}
          onDone={(message) => {
            setVoiding(null);
            setDone(message);
          }}
        >
          <p className="text-sm">{voiding ? t('voidRepaymentNote') : t('voidLoanNote')}</p>
        </VoidDialog>
      ) : null}
    </div>
  );
}
