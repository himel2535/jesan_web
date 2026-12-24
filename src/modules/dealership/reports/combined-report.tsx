'use client';

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Banknote,
  CreditCard,
  FileText,
  Handshake,
  HandCoins,
  Landmark,
  LayoutDashboard,
  Package,
  PiggyBank,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Tag,
  TrendingUp,
  Truck,
  Vault,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { LoadError } from '../master-data/shared/states';
import { useCombinedReport } from './api';
import { useCombinedParts, type CombinedFigure, type CombinedSection } from './combined-parts';
import { ReportPrintLink } from './print/sheet';
import { ReportRangeFilter, useReportRange } from './report-range';
import type { CombinedReportResponse } from './types';
import {
  KpiCard,
  KpiGrid,
  ReportEmpty,
  ReportLoading,
  ReportPage,
  ReportSection,
  ReportTable,
  ReportToolbar,
  usePreviousLabel,
  type ReportHue,
} from './ui/report-ui';

/**
 * Sales, purchases, collections, expenses and commission of one period side by side
 * (`report.view`; each part only with its own permission, which the API decides). Up to a week
 * lists every record, up to three months one row a day, longer one row a month.
 */
export function CombinedReport({ slug, businessId }: { slug: string; businessId: string }) {
  const tc = useTranslations('dealership.reports.combined');
  const range = useReportRange();
  const query = useCombinedReport(slug, businessId, { from: range.from, to: range.to });

  return (
    <ReportPage
      icon={LayoutDashboard}
      hue="blue"
      title={tc('title')}
      subtitle={tc('description')}
      actions={<ReportPrintLink />}
    >
      <ReportToolbar>
        <ReportRangeFilter state={range} />
        {query.data ? (
          <p className="ml-auto self-center text-sm font-medium text-[var(--dash-fg-muted)]">
            {tc(`detail.${query.data.detail}`)}
          </p>
        ) : null}
      </ReportToolbar>
      {query.isPending ? (
        <ReportLoading cards={5} />
      ) : query.isError ? (
        <LoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <div
          className={query.isPlaceholderData ? 'space-y-2.5 opacity-60' : 'space-y-2.5'}
          aria-busy={query.isFetching}
        >
          <Body data={query.data} />
        </div>
      )}
    </ReportPage>
  );
}

/** Each summary figure's colour and glyph. */
const LOOK: Record<string, { hue: ReportHue; icon: LucideIcon }> = {
  sales: { hue: 'blue', icon: ShoppingCart },
  purchases: { hue: 'green', icon: ShoppingBag },
  collections: { hue: 'purple', icon: HandCoins },
  expenses: { hue: 'orange', icon: Receipt },
  commission: { hue: 'aqua', icon: Handshake },
  due: { hue: 'green', icon: Wallet },
  cogs: { hue: 'indigo', icon: Package },
  gross: { hue: 'green', icon: TrendingUp },
  net: { hue: 'pink', icon: PiggyBank },
  cashFlow: { hue: 'aqua', icon: Vault },
  creditSales: { hue: 'orange', icon: Wallet },
  stockBuildUp: { hue: 'indigo', icon: Package },
  manualNet: { hue: 'purple', icon: HandCoins },
  financingNet: { hue: 'blue', icon: Landmark },
  opening: { hue: 'indigo', icon: Landmark },
  in: { hue: 'green', icon: ArrowDownToLine },
  out: { hue: 'orange', icon: ArrowUpFromLine },
  closing: { hue: 'blue', icon: Vault },
  supplierPurchased: { hue: 'purple', icon: ShoppingBag },
  supplierPaid: { hue: 'green', icon: Banknote },
  supplierAdvance: { hue: 'aqua', icon: HandCoins },
  supplierOpening: { hue: 'indigo', icon: Landmark },
};

const METHOD_HUES: readonly ReportHue[] = ['purple', 'blue', 'aqua', 'pink', 'indigo', 'green'];

/** A glyph for a payment method from its key (a business's own methods fall back to a card). */
function methodIcon(key: string): LucideIcon {
  const k = key.toLowerCase();
  if (k.includes('cash')) return Banknote;
  if (k.includes('bank')) return Landmark;
  if (k.includes('cheque') || k.includes('check')) return FileText;
  if (/(bkash|nagad|rocket|upay|mobile|mfs)/.test(k)) return Smartphone;
  return CreditCard;
}

function Body({ data }: { data: CombinedReportResponse }) {
  const tc = useTranslations('dealership.reports.combined');
  const t = useTranslations('dealership.reports');
  const parts = useCombinedParts(data);
  const previous = usePreviousLabel()(data.previous);
  const due = parts.figures.find((figure) => figure.key === 'due');
  const advance = parts.figures.find((figure) => figure.key === 'advance');
  const main = parts.figures.filter((figure) => figure.key !== 'due' && figure.key !== 'advance');

  const card = (figure: CombinedFigure, look = LOOK[figure.key] ?? LOOK.sales!) => (
    <KpiCard
      key={figure.key}
      hue={look.hue}
      icon={look.icon}
      label={figure.label}
      value={figure.value}
      note={figure.note}
      change={figure.change}
      rising={figure.risingIsBad ? 'bad' : 'good'}
      previous={previous}
      trend={figure.trend}
      negative={figure.negative}
    />
  );

  return (
    <>
      <ReportSection title={tc('sections.summary')}>
        <KpiGrid>{main.map((figure) => card(figure))}</KpiGrid>
      </ReportSection>
      {due ? (
        <KpiCard
          hue="green"
          icon={Wallet}
          label={due.label}
          value={due.value}
          negative={due.negative}
          tone="due"
        />
      ) : null}
      {advance ? (
        <KpiCard hue="blue" icon={Wallet} label={advance.label} value={advance.value} />
      ) : null}
      {parts.suppliers ? (
        <>
          <ReportSection title={tc('suppliers.title')}>
            <KpiGrid>
              {parts.suppliers.figures.map((figure) =>
                figure.key === 'supplierDue' ? (
                  <KpiCard
                    key={figure.key}
                    hue="pink"
                    icon={Truck}
                    label={figure.label}
                    value={figure.value}
                    note={figure.note}
                    tone="danger"
                  />
                ) : (
                  card(figure)
                ),
              )}
            </KpiGrid>
          </ReportSection>
          {parts.suppliers.table.rows.length > 0 ? (
            <TableSection section={parts.suppliers.table} empty={t('print.empty')} />
          ) : null}
        </>
      ) : null}
      {parts.profit ? (
        <ReportSection
          title={tc('profit.title')}
          note={parts.profitIncomplete ? tc('profit.incomplete') : undefined}
        >
          <KpiGrid>{parts.profit.map((figure) => card(figure))}</KpiGrid>
        </ReportSection>
      ) : null}
      {parts.bridge ? (
        <ReportSection title={tc('bridge.title')} note={tc('bridge.note')}>
          <KpiGrid>{parts.bridge.map((figure) => card(figure))}</KpiGrid>
        </ReportSection>
      ) : null}
      {parts.cash ? (
        <ReportSection title={tc('cash.title')}>
          <KpiGrid>{parts.cash.map((figure) => card(figure))}</KpiGrid>
        </ReportSection>
      ) : null}
      {parts.byMethod.length > 0 ? (
        <ReportSection title={tc('byMethod')}>
          <KpiGrid>
            {parts.byMethod.map((figure, index) =>
              card(figure, {
                hue: METHOD_HUES[index % METHOD_HUES.length]!,
                icon: methodIcon(figure.key),
              }),
            )}
          </KpiGrid>
        </ReportSection>
      ) : null}
      {parts.byCategory.length > 0 ? (
        <ReportSection title={tc('byCategory')}>
          <KpiGrid>
            {parts.byCategory.map((figure) => card(figure, { hue: 'orange', icon: Tag }))}
          </KpiGrid>
        </ReportSection>
      ) : null}
      {parts.moves.length > 0 ? (
        <ReportSection title={tc('money.title')}>
          <KpiGrid>
            {parts.moves.map((figure) => card(figure, { hue: 'indigo', icon: Wallet }))}
          </KpiGrid>
        </ReportSection>
      ) : null}
      {parts.accounts.length > 0 ? (
        <ReportSection title={tc('money.accounts')}>
          <KpiGrid>
            {parts.accounts.map((figure) => card(figure, { hue: 'aqua', icon: Wallet }))}
          </KpiGrid>
        </ReportSection>
      ) : null}
      {parts.sections.map((section) => (
        <TableSection key={section.key} section={section} empty={t('print.empty')} />
      ))}
    </>
  );
}

function TableSection({ section, empty }: { section: CombinedSection<never>; empty: string }) {
  return (
    <ReportSection title={section.title}>
      {section.rows.length === 0 && !section.opening ? (
        <ReportEmpty message={empty} />
      ) : (
        <ReportTable
          columns={section.columns.map((column, index) => ({ ...column, rowHeader: index === 0 }))}
          rows={section.rows}
          rowKey={section.rowKey}
          footer={section.footer.length ? section.footer : undefined}
          opening={section.opening}
        />
      )}
    </ReportSection>
  );
}
