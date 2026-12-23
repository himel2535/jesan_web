import {
  ArrowLeftRight,
  Boxes,
  CalendarRange,
  ChevronRight,
  FileText,
  HandCoins,
  Handshake,
  Landmark,
  LayoutDashboard,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/core/ui/cn';
import { DISC, type ReportHue } from './ui/hues';

export interface ReportLink {
  path: string;
  label: string;
  hint: string;
}

const LOOK: Record<string, { icon: LucideIcon; hue: ReportHue }> = {
  combined: { icon: LayoutDashboard, hue: 'blue' },
  sales: { icon: ShoppingCart, hue: 'blue' },
  purchases: { icon: ShoppingBag, hue: 'green' },
  collections: { icon: HandCoins, hue: 'purple' },
  dues: { icon: Wallet, hue: 'pink' },
  stock: { icon: Boxes, hue: 'indigo' },
  'stock-movements': { icon: ArrowLeftRight, hue: 'aqua' },
  expenses: { icon: Receipt, hue: 'orange' },
  commission: { icon: Handshake, hue: 'aqua' },
  'fiscal-year': { icon: CalendarRange, hue: 'indigo' },
  investment: { icon: Landmark, hue: 'green' },
  statements: { icon: FileText, hue: 'blue' },
};

/**
 * The reports to choose from: a card each, its round icon, name and what it shows. The cards
 * wrap and the last row's grow to fill it, so the page keeps no empty space.
 */
export function ReportsIndex({
  base,
  label,
  reports,
}: {
  base: string;
  label: string;
  reports: readonly ReportLink[];
}) {
  return (
    <nav
      aria-label={label}
      className="dash-scope flex flex-wrap gap-1.5 [&>*]:min-w-0 [&>*]:flex-[1_1_17rem]"
    >
      {reports.map((report) => {
        const look = LOOK[report.path] ?? { icon: LayoutDashboard, hue: 'blue' as const };
        const Icon = look.icon;
        return (
          <Link
            key={report.path}
            href={`${base}/${report.path}`}
            className="group flex min-h-20 items-center gap-1.5 rounded-card border border-[var(--rpt-card-border)] bg-[var(--rpt-card-bg)] p-2 shadow-[var(--dash-shadow)] transition-colors hover:border-[var(--dash-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--dash-primary)]"
          >
            <span
              aria-hidden
              className={cn(
                'inline-flex size-11 shrink-0 items-center justify-center rounded-full',
                DISC[look.hue],
              )}
            >
              <Icon className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-[var(--dash-fg)]">{report.label}</span>
              <span className="block text-sm text-[var(--dash-fg-muted)]">{report.hint}</span>
            </span>
            <ChevronRight
              aria-hidden
              className="size-5 shrink-0 text-[var(--dash-fg-muted)] transition-transform group-hover:translate-x-0.5"
            />
          </Link>
        );
      })}
    </nav>
  );
}
