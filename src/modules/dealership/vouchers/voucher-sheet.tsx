'use client';

import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { moneyInWords } from '@/core/i18n/amount-in-words';
import type { Locale } from '@/core/i18n/config';
import { useFormat } from '@/core/i18n/use-format';
import {
  DocColumns,
  DocFacts,
  DocParty,
  DocSignatures,
  DocTotalBar,
  PrintDocument,
  type DocFact,
} from '@/core/ui/print-document';
import { useBusinessDay } from '../capital/shared';
import { useIssuerLines } from '../sales/print/shared';

export interface VoucherSheetProps {
  title: string;
  /** The record's own number. */
  number: string;
  backHref: string;
  /** `YYYY-MM-DD`, the day the money moved. */
  date: string;
  /** Who paid or was paid; absent for a move inside the business. */
  party?: { label: string; lines: readonly (string | null | undefined)[] };
  facts?: readonly DocFact[];
  /** A table above the total (purchase lines, principal and interest). */
  children?: ReactNode;
  /** The amount the voucher is for; absent only when this user may not see it. */
  amount?: string;
  amountLabel: string;
  note?: string | null;
  preparedBy?: string;
  voided: boolean;
  voidReason?: string | null;
  /** The left signature line: who the money came from or went to. */
  signature?: string;
}

/**
 * The printed evidence of one money movement: number, date, the two parties, how it was paid,
 * the amount in figures and in words, and the signature lines. A voided record still prints,
 * stamped, with its reason.
 */
export function VoucherSheet({
  title,
  number,
  backHref,
  date,
  party,
  facts = [],
  children,
  amount,
  amountLabel,
  note,
  preparedBy,
  voided,
  voidReason,
  signature,
}: VoucherSheetProps) {
  const t = useTranslations('dealership.vouchers');
  const format = useFormat();
  const day = useBusinessDay();
  const issuer = useIssuerLines();
  const inWords = useAmountInWords();

  const issuerBlock = <DocParty label={t('from')} lines={issuer} />;
  return (
    <PrintDocument
      documentTitle={title}
      number={number}
      backHref={backHref}
      backLabel={t('back')}
      voided={voided}
      closing={false}
    >
      <DocColumns
        left={party ? <DocParty label={party.label} lines={party.lines} /> : issuerBlock}
        right={party ? issuerBlock : null}
      />
      <DocFacts
        items={[
          { label: t('date'), value: day(date) },
          ...facts,
          ...(preparedBy ? [{ label: t('preparedBy'), value: preparedBy }] : []),
        ]}
      />
      {voided ? (
        <p className="border border-doc-border px-3 py-2 text-sm font-semibold">
          {t('voided')}
          {voidReason ? ` ${t('voidReason')}: ${voidReason}` : ''}
        </p>
      ) : null}
      {children}
      {amount === undefined ? null : (
        <div className="space-y-1">
          <DocTotalBar label={amountLabel} value={format.money(amount)} />
          <p className="text-right text-sm font-medium">
            {t('inWords')}: {inWords(amount)}
          </p>
        </div>
      )}
      {note ? (
        <p className="text-sm">
          <span className="font-bold">{t('note')}: </span>
          {note}
        </p>
      ) : null}
      <DocSignatures left={signature ?? t('receiverSignature')} right={t('authorisedSignature')} />
    </PrintDocument>
  );
}

export function useAmountInWords() {
  const t = useTranslations('dealership.vouchers');
  const locale = useLocale() as Locale;
  return (amount: string) => {
    const words = moneyInWords(amount, locale);
    const text = words.paisa
      ? t('takaAndPaisa', { taka: words.taka, paisa: words.paisa })
      : t('takaOnly', { taka: words.taka });
    return words.negative ? `${t('minus')} ${text}` : text;
  };
}
