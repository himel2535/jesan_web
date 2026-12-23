'use client';

import { useTranslations } from 'next-intl';
import { useFormat } from '@/core/i18n/use-format';
import { useNameOf } from '../master-data/shared/display';
import { useMethodLabel, useUnitInfo } from '../sales/shared';
import type { PartyKind, PartyLine, PartyMoney, PartyProduct, PartyReport } from './party-data';
import { useBusinessDay } from './shared';

/** One column of a party table; the screen and the printed sheet use the same ones. */
export interface PartyColumn<R> {
  key: string;
  header: string;
  align?: 'right';
  cell: (row: R) => string;
}

/** A line of an order, delivery or purchase, with its document beside it. */
export type DocLine = PartyLine & {
  key: string;
  code: string;
  date: string;
  orderCode?: string;
};

export function linesOf<D extends { id: string; code: string; date: string; items: PartyLine[] }>(
  documents: readonly D[],
): DocLine[] {
  return documents.flatMap((doc) =>
    doc.items.map((item) => ({
      ...item,
      key: `${doc.id}-${item.product.id}`,
      code: doc.code,
      date: doc.date,
      ...('orderCode' in doc ? { orderCode: String(doc.orderCode) } : {}),
    })),
  );
}

/** The columns of every table of a party report. */
export function usePartyColumns(slug: string, businessId: string, kind: PartyKind) {
  const t = useTranslations('dealership.reports.party.columns');
  const format = useFormat();
  const day = useBusinessDay();
  const nameOf = useNameOf();
  const unit = useUnitInfo(slug, businessId);
  const methodLabel = useMethodLabel();

  const product = (p: PartyProduct) => nameOf({ nameEn: p.nameEn, nameBn: p.nameBn ?? null });
  const quantity = (value: string | undefined, p: PartyProduct) =>
    value === undefined ? '' : `${format.quantity(value)} ${unit.nameOf(p.unitKey)}`;
  const money = (value: string | undefined) => (value === undefined ? '' : format.money(value));

  type ProductRow = PartyReport['products'][number];
  const products = (rows: readonly ProductRow[]): PartyColumn<ProductRow>[] => {
    const has = (key: keyof ProductRow) => rows.some((row) => row[key] !== undefined);
    const qty = (key: 'orderedQuantity' | 'deliveredQuantity' | 'purchasedQuantity') =>
      has(key)
        ? [
            {
              key,
              header: t(key),
              align: 'right' as const,
              cell: (row: ProductRow) => quantity(row[key], row.product),
            },
          ]
        : [];
    const amount = (key: 'orderedAmount' | 'deliveredAmount' | 'purchasedAmount') =>
      has(key)
        ? [
            {
              key,
              header: t(key),
              align: 'right' as const,
              cell: (row: ProductRow) => money(row[key]),
            },
          ]
        : [];
    return [
      { key: 'product', header: t('product'), cell: (row) => product(row.product) },
      ...(kind === 'customer'
        ? [
            ...qty('orderedQuantity'),
            ...amount('orderedAmount'),
            ...qty('deliveredQuantity'),
            ...amount('deliveredAmount'),
          ]
        : [...qty('purchasedQuantity'), ...amount('purchasedAmount')]),
    ];
  };

  /** `which` picks the quantity columns: an order also shows delivered and still to deliver. */
  const lines = (
    rows: readonly DocLine[],
    which: 'order' | 'delivery' | 'purchase',
  ): PartyColumn<DocLine>[] => {
    const priced = rows.some((row) => row.unitPrice !== undefined);
    return [
      { key: 'date', header: t('date'), cell: (row) => day(row.date) },
      { key: 'code', header: t(`${which}No`), cell: (row) => row.code },
      ...(which === 'delivery'
        ? [{ key: 'order', header: t('orderNo'), cell: (row: DocLine) => row.orderCode ?? '' }]
        : []),
      { key: 'product', header: t('product'), cell: (row) => product(row.product) },
      {
        key: 'quantity',
        header: t('quantity'),
        align: 'right',
        cell: (row) => quantity(row.quantity, row.product),
      },
      ...(priced
        ? [
            {
              key: 'rate',
              header: t('rate'),
              align: 'right' as const,
              cell: (row: DocLine) => money(row.unitPrice),
            },
            {
              key: 'total',
              header: t('total'),
              align: 'right' as const,
              cell: (row: DocLine) => money(row.lineTotal),
            },
          ]
        : []),
      ...(which === 'order'
        ? [
            {
              key: 'delivered',
              header: t('delivered'),
              align: 'right' as const,
              cell: (row: DocLine) => quantity(row.deliveredQuantity, row.product),
            },
            {
              key: 'remaining',
              header: t('remaining'),
              align: 'right' as const,
              cell: (row: DocLine) => quantity(row.remainingQuantity, row.product),
            },
          ]
        : []),
    ];
  };

  const payments: PartyColumn<PartyMoney>[] = [
    { key: 'date', header: t('date'), cell: (row) => day(row.date) },
    { key: 'code', header: t('receiptNo'), cell: (row) => row.code },
    { key: 'method', header: t('method'), cell: (row) => methodLabel(row.method, row.account) },
    { key: 'amount', header: t('amount'), align: 'right', cell: (row) => money(row.amount) },
    {
      key: 'note',
      header: t('note'),
      cell: (row) =>
        [
          row.freightAmount && Number(row.freightAmount) > 0 ? t('freight') : '',
          row.reference,
          row.note,
        ]
          .filter(Boolean)
          .join(' · '),
    },
  ];

  return { products, lines, payments };
}
