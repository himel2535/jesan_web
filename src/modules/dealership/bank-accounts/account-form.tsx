'use client';

import { useTranslations } from 'next-intl';
import { useId, useRef, useState, type FormEvent } from 'react';
import { newIdempotencyKey } from '@/core/approvals/api';
import { useErrorMessage } from '@/core/api/field-errors';
import { Button } from '@/core/ui/button';
import { Modal } from '@/core/ui/modal';
import { Field, describedBy, inputClass } from '@/core/ui/text-field';
import { MONEY_PATTERN, cleanMoneyInput, sameMoney } from '@/core/lib/money';
import { MoneyInput, ReasonInput, TextInput, reasonError } from '../master-data/shared/fields';
import { FormError } from '../master-data/shared/states';
import { useMethodLabel } from '../sales/shared';
import { useCreateAccount, useUpdateAccount } from './api';
import {
  ACCOUNT_LIMITS,
  ACCOUNT_TYPES,
  type AccountType,
  type PaymentAccount,
  type PaymentAccountPatch,
} from './types';

const NUMBER = /^[A-Za-z0-9][A-Za-z0-9 -]{3,39}$/;
type Errors = Record<string, string | undefined>;

/**
 * Add a bank or mobile account, or correct one (`payment.account.manage`). The kind never
 * changes, and there is no opening balance: money already recorded is moved in from the fund. A
 * bank account also has a type and, for a CC or OD account, a limit it may go below zero by.
 */
export function AccountForm({
  slug,
  businessId,
  account,
  channels,
  onClose,
  onSaved,
}: {
  slug: string;
  businessId: string;
  account: PaymentAccount | null;
  channels: string[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const t = useTranslations('dealership.bankAccounts.form');
  const tt = useTranslations('dealership.bankAccounts.types');
  const tc = useTranslations('dealership.common');
  const id = useId();
  const methodLabel = useMethodLabel();
  const errorMessage = useErrorMessage();
  const create = useCreateAccount(slug, businessId);
  const update = useUpdateAccount(slug, businessId);
  const [idempotencyKey] = useState(newIdempotencyKey);
  const inFlight = useRef(false);

  const [channel, setChannel] = useState(account?.channel ?? '');
  const [bankName, setBankName] = useState(account?.bankName ?? '');
  const [branchName, setBranchName] = useState(account?.branchName ?? '');
  const [accountNumber, setAccountNumber] = useState(account?.accountNumber ?? '');
  const [accountName, setAccountName] = useState(account?.accountName ?? '');
  const [accountType, setAccountType] = useState<AccountType | ''>(account?.accountType ?? '');
  const [limit, setLimit] = useState(account?.overdraftLimit ?? '');
  const [note, setNote] = useState(account?.note ?? '');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const chosen = channel || (channels.includes('bank') ? 'bank' : (channels[0] ?? ''));
  const bank = chosen === 'bank';
  const numberChanged = account !== null && accountNumber.trim() !== account.accountNumber;
  const cleanLimit = cleanMoneyInput(limit);
  const limitChanged =
    account !== null && bank && !sameMoney(cleanLimit, account.overdraftLimit ?? null);
  const needsReason = numberChanged || limitChanged;

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;
    const found: Errors = {};
    if (!chosen) found.channel = tc('required');
    if (bank && !bankName.trim()) found.bankName = tc('required');
    if (bank && !branchName.trim()) found.branchName = tc('required');
    if (bank && !accountType) found.accountType = t('typeRequired');
    if (bank && cleanLimit && !MONEY_PATTERN.test(cleanLimit))
      found.overdraftLimit = tc('moneyInvalid');
    if (!NUMBER.test(accountNumber.trim())) found.accountNumber = t('numberInvalid');
    if (!accountName.trim()) found.accountName = tc('required');
    if (needsReason && reasonError(reason)) found.reason = tc('reasonRequired');
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;

    inFlight.current = true;
    try {
      if (account) {
        const patch: PaymentAccountPatch = {};
        if (bank && bankName.trim() !== account.bankName) patch.bankName = bankName.trim();
        if (bank && branchName.trim() !== account.branchName) patch.branchName = branchName.trim();
        if (bank && accountType && accountType !== account.accountType)
          patch.accountType = accountType;
        if (limitChanged) patch.overdraftLimit = cleanLimit || null;
        if (numberChanged) patch.accountNumber = accountNumber.trim();
        if (accountName.trim() !== account.accountName) patch.accountName = accountName.trim();
        if (note.trim() !== (account.note ?? '')) patch.note = note.trim();
        if (Object.keys(patch).length === 0) return setFormError(tc('nothingToChange'));
        if (needsReason) patch.reason = reason.trim();
        await update.mutateAsync({ id: account.id, patch });
        onSaved(tc('saved'));
      } else {
        await create.mutateAsync({
          input: {
            channel: chosen,
            ...(bank
              ? {
                  bankName: bankName.trim(),
                  branchName: branchName.trim(),
                  accountType: accountType || undefined,
                  ...(cleanLimit ? { overdraftLimit: cleanLimit } : {}),
                }
              : {}),
            accountNumber: accountNumber.trim(),
            accountName: accountName.trim(),
            ...(note.trim() ? { note: note.trim() } : {}),
          },
          idempotencyKey,
        });
        onSaved(tc('created'));
      }
      onClose();
    } catch (cause) {
      const split = errorMessage.split(cause, [
        'channel',
        'bankName',
        'branchName',
        'accountType',
        'overdraftLimit',
        'accountNumber',
        'accountName',
        'note',
        'reason',
      ]);
      setErrors(split.fields);
      setFormError(split.form);
    } finally {
      inFlight.current = false;
    }
  };

  const fid = (key: string) => `${id}-${key}`;
  const pending = create.isPending || update.isPending;
  const text = (
    key: 'bankName' | 'branchName' | 'accountNumber' | 'accountName' | 'note',
    value: string,
    set: (v: string) => void,
    required = true,
  ) => (
    <TextInput
      id={fid(key)}
      label={t(key === 'accountNumber' && !bank ? 'mobileNumber' : key)}
      value={value}
      onChange={set}
      error={errors[key]}
      maxLength={ACCOUNT_LIMITS[key]}
      required={required}
    />
  );

  return (
    <Modal
      open
      onClose={() => (pending ? undefined : onClose())}
      title={account ? t('editTitle') : t('newTitle')}
    >
      <form noValidate onSubmit={onSubmit} className="space-y-2.5">
        <FormError message={formError} />
        {account ? null : (
          <Field id={fid('channel')} label={t('channel')} error={errors.channel}>
            <select
              id={fid('channel')}
              value={chosen}
              onChange={(e) => setChannel(e.target.value)}
              className={inputClass}
            >
              {channels.map((c) => (
                <option key={c} value={c}>
                  {methodLabel(c)}
                </option>
              ))}
            </select>
          </Field>
        )}
        {bank ? text('bankName', bankName, setBankName) : null}
        {bank ? text('branchName', branchName, setBranchName) : null}
        {bank ? (
          <Field id={fid('type')} label={t('accountType')} error={errors.accountType}>
            <select
              id={fid('type')}
              value={accountType}
              required
              onChange={(e) => setAccountType(e.target.value as AccountType | '')}
              aria-invalid={Boolean(errors.accountType) || undefined}
              aria-describedby={describedBy(fid('type'), { error: Boolean(errors.accountType) })}
              className={inputClass}
            >
              <option value="">{t('typeChoose')}</option>
              {ACCOUNT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {tt(type)}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        {text('accountNumber', accountNumber, setAccountNumber)}
        {text('accountName', accountName, setAccountName)}
        {bank ? (
          <MoneyInput
            id={fid('limit')}
            label={t('overdraftLimit')}
            hint={t('overdraftLimitHint')}
            value={limit}
            onChange={setLimit}
            error={errors.overdraftLimit}
          />
        ) : null}
        {text('note', note, setNote, false)}
        {needsReason ? (
          <ReasonInput
            id={fid('reason')}
            value={reason}
            onChange={setReason}
            error={errors.reason}
          />
        ) : null}
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            {tc('cancel')}
          </Button>
          <Button type="submit" disabled={pending} aria-busy={pending}>
            {pending ? tc('saving') : account ? tc('save') : tc('create')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
