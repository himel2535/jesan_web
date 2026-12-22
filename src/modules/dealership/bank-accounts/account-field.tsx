'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Field, describedBy, inputClass } from '@/core/ui/text-field';
import { usePaymentAccounts } from './api';
import { accountText, channelOf } from './label';

export interface AccountChoice {
  /** The active accounts of the method; empty when it has none (cash, or none opened). */
  options: { id: string; text: string }[];
  /** The chosen account, or '' when none is chosen. A single account is chosen by itself. */
  accountId: string;
  /** An account must be chosen before saving. */
  missing: boolean;
  pick: (id: string) => void;
}

export function useAccountChoice(
  slug: string,
  businessId: string,
  method: string,
  {
    initial = '',
    enabled = true,
    auto = true,
  }: { initial?: string; enabled?: boolean; auto?: boolean } = {},
): AccountChoice {
  const [picked, setPicked] = useState(initial);
  const list = usePaymentAccounts(slug, businessId, enabled);
  const channel = channelOf(method);
  const options = (list.data?.items ?? [])
    .filter((account) => account.isActive && account.channel === channel)
    .map((account) => ({ id: account.id, text: accountText(account) }));
  const accountId = options.some((o) => o.id === picked)
    ? picked
    : auto && options.length === 1
      ? options[0]!.id
      : '';
  const missing = auto && options.length > 0 && !accountId;
  return { options, accountId, missing, pick: setPicked };
}

/** Which account the money goes through; nothing at all when the method has no accounts. */
export function AccountField({
  id,
  choice,
  label,
  error,
}: {
  id: string;
  choice: AccountChoice;
  label?: string;
  error?: string;
}) {
  const t = useTranslations('dealership.bankAccounts.field');
  if (choice.options.length === 0) return null;
  return (
    <Field id={id} label={label ?? t('label')} error={error}>
      <select
        id={id}
        value={choice.accountId}
        onChange={(e) => choice.pick(e.target.value)}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy(id, { error: Boolean(error) })}
        className={inputClass}
      >
        <option value="">{t('choose')}</option>
        {choice.options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.text}
          </option>
        ))}
      </select>
    </Field>
  );
}
