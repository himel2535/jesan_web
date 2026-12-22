'use client';

import {
  ArrowRightLeft,
  Ban,
  CalendarDays,
  CreditCard,
  Hash,
  StickyNote,
  Wallet,
} from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useCan } from '@/core/auth/can';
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
  StatusPill,
  VoidNote,
  presentItems,
  type DetailField,
} from '@/core/ui/detail-page';
import { DetailSkeleton } from '@/core/ui/skeleton';
import { Money } from '../master-data/shared/display';
import { LoadError, Notice } from '../master-data/shared/states';
import { useMethodTransfer, useVoidMethodTransfer } from './api';
import { useBusinessDay, useMethodLabel } from './shared';
import { VoidDialog } from './void-dialog';
import type { MethodTransfer } from './types';
import { VoucherLink } from '../vouchers/voucher-link';

/** One move between methods, with the one thing the owner may do: void it. */
export function MethodTransferDetail({
  slug,
  businessId,
  id,
}: {
  slug: string;
  businessId: string;
  id: string;
}) {
  const query = useMethodTransfer(slug, businessId, id);
  if (query.isPending) return <DetailSkeleton lines={4} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  return <View slug={slug} businessId={businessId} transfer={query.data} />;
}

function View({
  slug,
  businessId,
  transfer: x,
}: {
  slug: string;
  businessId: string;
  transfer: MethodTransfer;
}) {
  const t = useTranslations('dealership.capital');
  const tm = useTranslations('dealership.capital.methodTransfers');
  const tn = useTranslations('dealership.nav');
  const tc = useTranslations('dealership.common');
  const td = useTranslations('detail');
  const format = useFormat();
  const day = useBusinessDay();
  const methodLabel = useMethodLabel();
  const canManage = useCan('capital.manage');
  const voidTransfer = useVoidMethodTransfer(slug, businessId);
  const saved = useSearchParams().get('saved');
  const [notice, setNotice] = useState<string | null>(saved === 'created' ? tm('created') : null);
  const [dialog, setDialog] = useState(false);
  const home = `/b/${encodeURIComponent(slug)}`;
  const when = (iso: string) => format.date(iso, { dateStyle: 'medium', timeStyle: 'short' });
  const route = tm('route', {
    from: methodLabel(x.fromMethod, x.fromAccount),
    to: methodLabel(x.toMethod, x.toAccount),
  });

  const rows: DetailField[] = [
    { icon: <CalendarDays />, label: t('common.date'), value: day(x.entryDate) },
    { icon: <CreditCard />, label: tm('from'), value: methodLabel(x.fromMethod, x.fromAccount) },
    { icon: <CreditCard />, label: tm('to'), value: methodLabel(x.toMethod, x.toAccount) },
    { icon: <Hash />, label: tm('reference'), value: x.reference ?? '—' },
    { icon: <StickyNote />, label: t('common.note'), value: x.note ?? '—' },
  ];

  return (
    <DetailPage>
      <Breadcrumbs
        homeHref={home}
        items={[
          { label: tn('capital'), href: `${home}/capital` },
          { label: t('tabs.methodTransfers'), href: `${home}/capital/method-transfers` },
          { label: x.code },
        ]}
      />
      <DetailHero
        icon={<ArrowRightLeft />}
        title={tm('detailTitle', { code: x.code })}
        subtitle={route}
        status={
          <StatusPill tone={x.status === 'void' ? 'danger' : 'success'}>
            {t(`status.${x.status}`)}
          </StatusPill>
        }
        moreItems={
          x.status === 'active' && canManage
            ? presentItems([
                {
                  key: 'void',
                  label: t('actions.void'),
                  icon: <Ban aria-hidden className="size-4" />,
                  tone: 'danger',
                  onSelect: () => setDialog(true),
                },
              ])
            : []
        }
        extra={<VoucherLink slug={slug} path={`capital/method-transfers/${x.id}`} code={x.code} />}
      />
      <Notice>{notice}</Notice>
      {x.status === 'void' ? (
        <VoidNote
          title={t('common.voidedTitle')}
          byline={
            x.voidedBy && x.voidedAt
              ? t('common.voidedBy', { name: x.voidedBy.name, date: when(x.voidedAt) })
              : null
          }
          reasonLabel={t('common.voidReason')}
          reason={x.voidReason}
        />
      ) : null}
      <DetailStats>
        <DetailStat
          emphasis
          icon={<Wallet />}
          label={t('common.amount')}
          value={<Money value={x.amount} className="font-semibold" />}
        />
      </DetailStats>
      <DetailSections>
        <DetailSection icon={<ArrowRightLeft />} title={tc('sections.info')} rows={rows} />
      </DetailSections>
      <DetailMeta
        items={[
          td('createdBy', { name: x.createdBy.name }),
          td('createdOn', { date: when(x.createdAt) }),
        ]}
      />
      {dialog ? (
        <VoidDialog
          title={tm('void.title', { code: x.code })}
          confirmLabel={tm('void.confirm')}
          doneMessage={tm('void.done')}
          pending={voidTransfer.isPending}
          run={(reason) => voidTransfer.mutateAsync({ id: x.id, reason })}
          onClose={() => setDialog(false)}
          onDone={(message) => (setDialog(false), setNotice(message))}
        >
          <p>
            {tm('void.body', {
              to: methodLabel(x.toMethod, x.toAccount),
              from: methodLabel(x.fromMethod, x.fromAccount),
            })}
          </p>
        </VoidDialog>
      ) : null}
    </DetailPage>
  );
}
