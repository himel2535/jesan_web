'use client';

import {
  ArrowLeftRight,
  Ban,
  Building2,
  CalendarDays,
  CreditCard,
  StickyNote,
  Tag,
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
import { Money, useNameOf } from '../master-data/shared/display';
import { LoadError, Notice } from '../master-data/shared/states';
import { useFundTransfer, useVoidFundTransfer } from './api';
import { useBusinessDay, useMethodLabel } from './shared';
import { VoidDialog } from './void-dialog';
import type { FundTransfer } from './types';
import { VoucherLink } from '../vouchers/voucher-link';

/** One transfer as this business sees it, with the one thing the owner may do: void it. */
export function TransferDetail({
  slug,
  businessId,
  id,
}: {
  slug: string;
  businessId: string;
  id: string;
}) {
  const query = useFundTransfer(slug, businessId, id);
  if (query.isPending) return <DetailSkeleton lines={4} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  return <TransferView slug={slug} businessId={businessId} transfer={query.data} />;
}

function TransferView({
  slug,
  businessId,
  transfer: x,
}: {
  slug: string;
  businessId: string;
  transfer: FundTransfer;
}) {
  const t = useTranslations('dealership.capital');
  const tn = useTranslations('dealership.nav');
  const tc = useTranslations('dealership.common');
  const td = useTranslations('detail');
  const format = useFormat();
  const nameOf = useNameOf();
  const day = useBusinessDay();
  const methodLabel = useMethodLabel();
  const canManage = useCan('capital.manage');
  const voidTransfer = useVoidFundTransfer(slug, businessId);
  const saved = useSearchParams().get('saved');
  const [notice, setNotice] = useState<string | null>(
    saved === 'created' ? t('transfers.created') : null,
  );
  const [dialog, setDialog] = useState(false);
  const home = `/b/${encodeURIComponent(slug)}`;
  const when = (iso: string) => format.date(iso, { dateStyle: 'medium', timeStyle: 'short' });
  const counterpart = nameOf(x.counterpart);

  const rows: DetailField[] = [
    { icon: <CalendarDays />, label: t('common.date'), value: day(x.entryDate) },
    { icon: <Building2 />, label: t(`transfers.sideLabel.${x.side}`), value: counterpart },
    { icon: <Tag />, label: t('transfers.kind'), value: t(`transfers.kinds.${x.kind}`) },
    { icon: <CreditCard />, label: t('common.method'), value: methodLabel(x.method, x.account) },
    { icon: <StickyNote />, label: t('common.note'), value: x.note ?? '—' },
  ];

  return (
    <DetailPage>
      <Breadcrumbs
        homeHref={home}
        items={[
          { label: tn('capital'), href: `${home}/capital` },
          { label: t('tabs.transfers'), href: `${home}/capital/transfers` },
          { label: x.code },
        ]}
      />
      <DetailHero
        icon={<ArrowLeftRight />}
        title={t('transfers.detailTitle', { code: x.code })}
        subtitle={t(`transfers.sideTo.${x.side}`, { business: counterpart })}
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
        extra={<VoucherLink slug={slug} path={`capital/transfers/${x.id}`} code={x.code} />}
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
          hue={x.side === 'in' ? 'green' : 'orange'}
          icon={<Wallet />}
          label={t('common.amount')}
          value={<Money value={x.amount} className="font-semibold" />}
        />
      </DetailStats>
      <DetailSections>
        <DetailSection icon={<ArrowLeftRight />} title={tc('sections.info')} rows={rows} />
      </DetailSections>
      <DetailMeta
        items={[
          td('createdBy', { name: x.createdBy.name }),
          td('createdOn', { date: when(x.createdAt) }),
        ]}
      />
      {dialog ? (
        <VoidDialog
          title={t('transfers.void.title', { code: x.code })}
          confirmLabel={t('transfers.void.confirm')}
          doneMessage={t('transfers.void.done')}
          pending={voidTransfer.isPending}
          run={(reason) => voidTransfer.mutateAsync({ id: x.id, reason })}
          onClose={() => setDialog(false)}
          onDone={(message) => (setDialog(false), setNotice(message))}
        >
          <p>{t(`transfers.void.body.${x.kind}`, { business: counterpart })}</p>
        </VoidDialog>
      ) : null}
    </DetailPage>
  );
}
