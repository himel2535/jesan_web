'use client';

import {
  CalendarDays,
  CreditCard,
  FileText,
  FolderOpen,
  Receipt,
  StickyNote,
  Wallet,
} from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useFormat } from '@/core/i18n/use-format';
import {
  Breadcrumbs,
  DetailHero,
  DetailMeta,
  DetailPage,
  DetailSection,
  DetailSections,
  DetailStat,
  DetailStats,
  ItemButton,
  StatusPill,
  VoidNote,
  type DetailField,
} from '@/core/ui/detail-page';
import { Money, useNameOf } from '../master-data/shared/display';
import { LoadError, Notice } from '../master-data/shared/states';
import { useExpense } from './api';
import { useExpenseActions } from './expense-actions';
import { DetailSkeleton } from './skeletons';
import { useBusinessDay, useMethodLabel } from './shared';
import type { Expense } from './types';
import { VoucherLink } from '../vouchers/voucher-link';

/** One expense, with the actions the user may take on it. */
export function ExpenseDetail({
  slug,
  businessId,
  id,
}: {
  slug: string;
  businessId: string;
  id: string;
}) {
  const query = useExpense(slug, businessId, id);
  if (query.isPending) return <DetailSkeleton lines={4} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  return <ExpenseView slug={slug} businessId={businessId} expense={query.data} />;
}

function ExpenseView({
  slug,
  businessId,
  expense: e,
}: {
  slug: string;
  businessId: string;
  expense: Expense;
}) {
  const t = useTranslations('dealership.expenses');
  const tx = useTranslations('dealership.expenses.common');
  const tn = useTranslations('dealership.nav');
  const tc = useTranslations('dealership.common');
  const td = useTranslations('detail');
  const format = useFormat();
  const nameOf = useNameOf();
  const day = useBusinessDay();
  const methodLabel = useMethodLabel();
  const saved = useSearchParams().get('saved');
  const [notice, setNotice] = useState<string | null>(
    saved === 'created' ? t('form.created') : null,
  );
  const actions = useExpenseActions({ slug, businessId, expense: e, onDone: setNotice });
  const home = `/b/${encodeURIComponent(slug)}`;
  const when = (iso: string) => format.date(iso, { dateStyle: 'medium', timeStyle: 'short' });
  const title = t('detail.title', { code: e.code });

  const rows: DetailField[] = [
    { icon: <CalendarDays />, label: t('expenseDate'), value: day(e.expenseDate) },
    { icon: <FolderOpen />, label: t('category'), value: nameOf(e.category) },
    { icon: <CreditCard />, label: t('method'), value: methodLabel(e.method, e.account) },
    { icon: <StickyNote />, label: tx('note'), value: e.note ?? '—' },
    { icon: <FileText />, label: t('proofNote'), value: e.proofNote ?? '—' },
  ];

  return (
    <DetailPage>
      <Breadcrumbs
        homeHref={home}
        items={[{ label: tn('expenses'), href: `${home}/expenses` }, { label: e.code }]}
      />
      <DetailHero
        icon={<Receipt />}
        title={title}
        subtitle={nameOf(e.category)}
        status={
          <StatusPill tone={e.status === 'void' ? 'danger' : 'success'}>
            {t(`status.${e.status}`)}
          </StatusPill>
        }
        extra={<VoucherLink slug={slug} path={`expenses/${e.id}`} code={e.code} />}
        primaryAction={actions.correctItem ? <ItemButton item={actions.correctItem} /> : null}
        moreItems={actions.otherItems}
      />
      <Notice>{notice}</Notice>
      {e.status === 'void' ? (
        <VoidNote
          title={tx('voidedTitle')}
          byline={
            e.voidedBy && e.voidedAt
              ? tx('voidedBy', { name: e.voidedBy.name, date: when(e.voidedAt) })
              : null
          }
          reasonLabel={tx('voidReason')}
          reason={e.voidReason}
        />
      ) : null}
      <DetailStats>
        <DetailStat
          emphasis
          icon={<Wallet />}
          label={tx('amount')}
          value={<Money value={e.amount} className="font-semibold" />}
        />
      </DetailStats>
      <DetailSections>
        <DetailSection icon={<Receipt />} title={tc('sections.info')} rows={rows} />
      </DetailSections>
      <DetailMeta
        items={[
          td('createdBy', { name: e.createdBy.name }),
          td('createdOn', { date: when(e.createdAt) }),
        ]}
      />
      {actions.dialogs}
    </DetailPage>
  );
}
