'use client';

import { useTranslations } from 'next-intl';
import { type ReactNode } from 'react';
import { useSession } from '@/core/auth/session-context';
import { useFormat } from '@/core/i18n/use-format';
import { DocColumns, DocFacts, DocParty, DocSignatures } from '@/core/ui/print-document';
import { PrintDocument, type DocFact } from '@/core/ui/print-document';
import type { LedgerItem } from '../accounts/types';
import { useLoan } from '../balance-sheet/api';
import { accountText } from '../bank-accounts/label';
import type { AccountStatement } from '../bank-accounts/types';
import { useBusinessInvestor, useInvestor } from '../capital/api';
import type { CapitalEntry, FundTransfer, Investor } from '../capital/types';
import { useNameOf } from '../master-data/shared/display';
import { PrintTable, SheetState, type SheetKpi } from '../reports/print/sheet';
import { SheetKpis } from '../reports/print/sheet';
import { useIssuerLines } from '../sales/print/shared';
import { useBusinessDay, useMethodLabel } from '../sales/shared';
import { Code, useBalanceText } from './cells';
import { businessPath, useAllRows, usePeriodText, useUrlFilters } from './data';

interface Sheet {
  slug: string;
  businessId: string;
}

/** A statement's frame: who it is about, the period, the figures, the lines and signatures. */
function StatementSheet({
  title,
  period,
  backHref,
  partyLabel,
  party,
  facts = [],
  kpis,
  children,
}: {
  title: string;
  period: string;
  backHref: string;
  partyLabel: string;
  party: readonly (string | null | undefined)[];
  facts?: readonly DocFact[];
  kpis: readonly SheetKpi[];
  children: ReactNode;
}) {
  const t = useTranslations('dealership.statements');
  const tr = useTranslations('dealership.reports.print');
  const format = useFormat();
  const issuer = useIssuerLines();
  const me = useSession();
  return (
    <PrintDocument
      documentTitle={title}
      subtitle={period}
      backHref={backHref}
      backLabel={t('back')}
      closing={false}
      wide
    >
      <DocColumns
        left={<DocParty label={partyLabel} lines={party} />}
        right={<DocParty label={tr('from')} lines={issuer} />}
      />
      <DocFacts
        items={[
          { label: tr('period'), value: period },
          ...facts,
          {
            label: tr('printedOn'),
            value: format.date(new Date(), { dateStyle: 'medium', timeStyle: 'short' }),
          },
          { label: tr('printedBy'), value: me.user.name },
        ]}
      />
      <SheetKpis items={kpis} />
      {children}
      <DocSignatures
        left={tr('preparedBy')}
        middle={t('partySignature')}
        right={tr('approvedBy')}
      />
    </PrintDocument>
  );
}

type AccountRow = LedgerItem & { balanceAfter?: string };

export function AccountStatementPrint({ slug, businessId, id }: Sheet & { id: string }) {
  const t = useTranslations('dealership.statements');
  const tl = useTranslations('dealership.accounts.ledger');
  const day = useBusinessDay();
  const format = useFormat();
  const methodLabel = useMethodLabel();
  const balance = useBalanceText();
  const period = usePeriodText();
  const filters = useUrlFilters(['from', 'to']);
  const query = useAllRows<Omit<AccountStatement, 'items'> & { items: AccountRow[] }>(
    slug,
    businessId,
    'accountStatement',
    `payment-accounts/${encodeURIComponent(id)}/statement`,
    filters,
  );
  if (!query.data) return <SheetState error={query.error} onRetry={() => void query.refetch()} />;
  const data = query.data;
  const title = t('titles.account');
  return (
    <StatementSheet
      title={title}
      period={period(data.from, data.to)}
      backHref={`${businessPath(slug)}/bank-accounts/${id}`}
      partyLabel={t('account')}
      party={[accountText(data.account), data.account.accountName]}
      kpis={[
        { key: 'opening', label: t('openingBalance'), value: balance(data.openingBalance) },
        { key: 'in', label: t('moneyIn'), value: format.money(data.totalIn) },
        { key: 'out', label: t('moneyOut'), value: format.money(data.totalOut) },
        { key: 'closing', label: t('closingBalance'), value: balance(data.closingBalance) },
      ]}
    >
      <PrintTable<AccountRow>
        label={title}
        rows={data.items}
        rowKey={(r) => r.id}
        opening={[null, null, t('openingBalance'), null, null, balance(data.openingBalance)]}
        footer={[
          t('total'),
          null,
          null,
          format.money(data.totalIn),
          format.money(data.totalOut),
          balance(data.closingBalance),
        ]}
        columns={[
          { key: 'date', header: t('date'), cell: (r) => day(r.entryDate) },
          { key: 'code', header: t('number'), cell: (r) => r.code ?? '' },
          {
            key: 'details',
            header: t('details'),
            cell: (r) => (
              <>
                {tl(`types.${r.type}`)}
                {r.method ? (
                  <span className="text-doc-muted"> — {methodLabel(r.method)}</span>
                ) : null}
                {r.note ? <span className="block text-doc-muted">{r.note}</span> : null}
              </>
            ),
          },
          {
            key: 'in',
            header: t('moneyIn'),
            align: 'right',
            cell: (r) => (r.direction === 'in' ? format.money(r.amount) : ''),
          },
          {
            key: 'out',
            header: t('moneyOut'),
            align: 'right',
            cell: (r) => (r.direction === 'out' ? format.money(r.amount) : ''),
          },
          {
            key: 'balance',
            header: t('balance'),
            align: 'right',
            cell: (r) => (r.balanceAfter === undefined ? '' : balance(r.balanceAfter)),
          },
        ]}
      />
    </StatementSheet>
  );
}

function investorFigures(
  v: Investor,
  t: (key: 'timesInvested' | 'timesWithdrawn' | 'net') => string,
  format: ReturnType<typeof useFormat>,
): SheetKpi[] {
  return [
    {
      key: 'in',
      label: `${t('timesInvested')}: ${format.number(v.timesInvested)}`,
      value: format.money(v.totalInvested),
    },
    {
      key: 'out',
      label: `${t('timesWithdrawn')}: ${format.number(v.timesWithdrawn)}`,
      value: format.money(v.totalWithdrawn),
    },
    { key: 'net', label: t('net'), value: format.money(v.net) },
  ];
}

/** Every time this investor put money in or took it out. */
export function InvestorStatement({ slug, businessId, id }: Sheet & { id: string }) {
  const t = useTranslations('dealership.statements');
  const tc = useTranslations('dealership.capital');
  const day = useBusinessDay();
  const format = useFormat();
  const methodLabel = useMethodLabel();
  const period = usePeriodText();
  const investor = useInvestor(slug, businessId, id);
  const filters = useUrlFilters(['from', 'to']);
  const query = useAllRows<{
    items: CapitalEntry[];
    totalInvested?: string;
    totalWithdrawn?: string;
  }>(slug, businessId, 'capital', 'capital', { ...filters, investorId: id });
  if (!query.data || !investor.data) {
    return (
      <SheetState
        error={query.error ?? investor.error}
        onRetry={() => void Promise.all([query.refetch(), investor.refetch()])}
      />
    );
  }
  const v = investor.data;
  const title = t('titles.investor');
  return (
    <StatementSheet
      title={title}
      period={period(filters.from, filters.to)}
      backHref={`${businessPath(slug)}/capital/investors/${id}`}
      partyLabel={t('investor')}
      party={[v.name, v.code, v.phone, v.address]}
      kpis={investorFigures(v, t, format)}
    >
      <PrintTable<CapitalEntry>
        label={title}
        rows={[...query.data.items].reverse()}
        rowKey={(r) => r.id}
        footer={[
          t('total'),
          null,
          null,
          null,
          format.money(query.data.totalInvested ?? '0.00'),
          format.money(query.data.totalWithdrawn ?? '0.00'),
        ]}
        columns={[
          { key: 'date', header: t('date'), cell: (r) => day(r.entryDate) },
          { key: 'code', header: t('number'), cell: (r) => <Code {...r} /> },
          { key: 'method', header: t('method'), cell: (r) => methodLabel(r.method, r.account) },
          { key: 'note', header: t('note'), cell: (r) => r.note ?? '' },
          {
            key: 'investment',
            header: tc('entries.kinds.investment'),
            align: 'right',
            cell: (r) => (r.kind === 'investment' ? format.money(r.amount) : ''),
          },
          {
            key: 'withdrawal',
            header: tc('entries.kinds.withdrawal'),
            align: 'right',
            cell: (r) => (r.kind === 'withdrawal' ? format.money(r.amount) : ''),
          },
        ]}
      />
      <p className="mt-2 text-xs text-doc-muted">{t('voidNote')}</p>
    </StatementSheet>
  );
}

/** Every transfer between this business and another of the owner's. */
export function BusinessInvestorStatement({
  slug,
  businessId,
  businessSlug,
}: Sheet & { businessSlug: string }) {
  const t = useTranslations('dealership.statements');
  const tc = useTranslations('dealership.capital');
  const day = useBusinessDay();
  const format = useFormat();
  const nameOf = useNameOf();
  const methodLabel = useMethodLabel();
  const period = usePeriodText();
  const investor = useBusinessInvestor(slug, businessId, businessSlug);
  const filters = useUrlFilters(['from', 'to']);
  const query = useAllRows<{ items: FundTransfer[]; totalIn?: string; totalOut?: string }>(
    slug,
    businessId,
    'fundTransfers',
    'fund-transfers',
    { ...filters, counterpart: businessSlug },
  );
  if (!query.data || !investor.data) {
    return (
      <SheetState
        error={query.error ?? investor.error}
        onRetry={() => void Promise.all([query.refetch(), investor.refetch()])}
      />
    );
  }
  const v = investor.data;
  const title = t('titles.investor');
  return (
    <StatementSheet
      title={title}
      period={period(filters.from, filters.to)}
      backHref={`${businessPath(slug)}/capital/investors/from-business/${businessSlug}`}
      partyLabel={t('business')}
      party={[v.business ? nameOf(v.business) : v.name]}
      kpis={investorFigures(v, t, format)}
    >
      <PrintTable<FundTransfer>
        label={title}
        rows={[...query.data.items].reverse()}
        rowKey={(r) => r.id}
        footer={[
          t('total'),
          null,
          null,
          null,
          format.money(query.data.totalIn ?? '0.00'),
          format.money(query.data.totalOut ?? '0.00'),
        ]}
        columns={[
          { key: 'date', header: t('date'), cell: (r) => day(r.entryDate) },
          { key: 'code', header: t('number'), cell: (r) => <Code {...r} /> },
          { key: 'type', header: t('type'), cell: (r) => tc(`transfers.kinds.${r.kind}`) },
          { key: 'method', header: t('method'), cell: (r) => methodLabel(r.method, r.account) },
          {
            key: 'in',
            header: tc('transfers.sides.in'),
            align: 'right',
            cell: (r) => (r.side === 'in' ? format.money(r.amount) : ''),
          },
          {
            key: 'out',
            header: tc('transfers.sides.out'),
            align: 'right',
            cell: (r) => (r.side === 'out' ? format.money(r.amount) : ''),
          },
        ]}
      />
      <p className="mt-2 text-xs text-doc-muted">{t('voidNote')}</p>
    </StatementSheet>
  );
}

/** A loan taken and everything repaid on it. */
export function LoanStatement({ slug, businessId, id }: Sheet & { id: string }) {
  const t = useTranslations('dealership.statements');
  const day = useBusinessDay();
  const format = useFormat();
  const methodLabel = useMethodLabel();
  const period = usePeriodText();
  const query = useLoan(slug, businessId, id);
  if (!query.data) return <SheetState error={query.error} onRetry={() => void query.refetch()} />;
  const loan = query.data;
  const title = t('titles.loan');
  type Row = (typeof loan.repayments)[number];
  return (
    <StatementSheet
      title={title}
      period={period()}
      backHref={`${businessPath(slug)}/balance-sheet/loans/${id}`}
      partyLabel={t('lender')}
      party={[loan.lenderName, loan.code]}
      facts={[
        { label: t('date'), value: day(loan.entryDate) },
        { label: t('method'), value: methodLabel(loan.method, loan.account) },
      ]}
      kpis={[
        { key: 'amount', label: t('loanAmount'), value: format.money(loan.amount) },
        { key: 'repaid', label: t('repaid'), value: format.money(loan.repaid) },
        { key: 'interest', label: t('interest'), value: format.money(loan.interestPaid) },
        { key: 'due', label: t('outstanding'), value: format.money(loan.outstanding) },
      ]}
    >
      <PrintTable<Row>
        label={title}
        rows={loan.repayments}
        rowKey={(r) => r.id}
        footer={[
          t('total'),
          null,
          null,
          format.money(loan.repaid),
          format.money(loan.interestPaid),
        ]}
        columns={[
          { key: 'date', header: t('date'), cell: (r) => day(r.entryDate) },
          { key: 'code', header: t('number'), cell: (r) => <Code {...r} /> },
          { key: 'method', header: t('method'), cell: (r) => methodLabel(r.method, r.account) },
          {
            key: 'principal',
            header: t('principal'),
            align: 'right',
            cell: (r) => format.money(r.principal),
          },
          {
            key: 'interest',
            header: t('interest'),
            align: 'right',
            cell: (r) => format.money(r.interest),
          },
        ]}
      />
    </StatementSheet>
  );
}
