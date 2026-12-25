'use client';

import { useTranslations } from 'next-intl';
import { useDeferredValue, useId, useRef, useState } from 'react';
import { newIdempotencyKey } from '@/core/approvals/api';
import { useErrorMessage } from '@/core/api/field-errors';
import { useCan } from '@/core/auth/can';
import { Button } from '@/core/ui/button';
import { Field, describedBy, inputClass } from '@/core/ui/text-field';
import { TextInput } from '../master-data/shared/fields';
import { FormError } from '../master-data/shared/states';
import { useCreateInvestor, useInvestors } from './api';
import { INVESTOR_LIMITS, type InvestorRef } from './types';

/**
 * Who is putting the money in (or taking it out): one recorded investor of this business, found
 * by name, code or phone. The list is the active ones only (the API refuses an inactive one). When
 * the investor is not recorded yet, the owner can add one right here without leaving the form.
 */
export function InvestorPicker({
  slug,
  businessId,
  value,
  onChange,
  error,
}: {
  slug: string;
  businessId: string;
  value: string;
  onChange: (investor: InvestorRef | null) => void;
  error?: string;
}) {
  const t = useTranslations('dealership.capital.investors');
  const id = useId();
  const canManage = useCan('capital.manage');
  const errorMessage = useErrorMessage();
  const [search, setSearch] = useState('');
  const deferred = useDeferredValue(search.trim());
  const query = useInvestors(slug, businessId, {
    search: deferred || undefined,
    active: 'true',
    sort: 'name',
    page: 1,
  });
  const create = useCreateInvestor(slug, businessId);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | undefined>();
  const [phoneError, setPhoneError] = useState<string | undefined>();
  const [key, setKey] = useState(newIdempotencyKey);
  const inFlight = useRef(false);

  // Business rows are not investors one can record money against: only people are listed.
  const people = (query.data?.items ?? []).filter((item) => item.type === 'person' && item.id);
  const total = query.data?.summary.investorCount ?? 0;

  const add = async () => {
    if (inFlight.current) return;
    if (!name.trim()) {
      setNameError(t('picker.nameRequired'));
      return;
    }
    setNameError(undefined);
    setPhoneError(undefined);
    setAddError(null);
    inFlight.current = true;
    try {
      const saved = await create.mutateAsync({
        input: { name: name.trim(), ...(phone.trim() ? { phone: phone.trim() } : {}) },
        idempotencyKey: key,
      });
      onChange(saved.id ? { id: saved.id, code: saved.code ?? '', name: saved.name } : null);
      setAdding(false);
      setName('');
      setPhone('');
      setKey(newIdempotencyKey());
    } catch (cause) {
      const split = errorMessage.split(cause, ['name', 'phone']);
      setNameError(split.fields.name);
      setPhoneError(split.fields.phone);
      setAddError(split.form);
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
      <div className="grid gap-2.5 sm:grid-cols-2">
        <Field
          id={`${id}-search`}
          label={t('picker.search')}
          hint={total > people.length && !deferred ? t('picker.more') : undefined}
        >
          <input
            id={`${id}-search`}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('filters.searchPlaceholder')}
            className={inputClass}
          />
        </Field>
        <Field id={`${id}-investor`} label={t('picker.label')} error={error}>
          <select
            id={`${id}-investor`}
            value={value}
            onChange={(e) => {
              const picked = people.find((p) => p.id === e.target.value);
              onChange(
                picked?.id ? { id: picked.id, code: picked.code ?? '', name: picked.name } : null,
              );
            }}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={describedBy(`${id}-investor`, { error: Boolean(error) })}
            className={inputClass}
          >
            <option value="">{t('picker.choose')}</option>
            {people.map((p) => (
              <option key={p.id} value={p.id ?? ''}>
                {p.name} ({p.code})
              </option>
            ))}
            {value && !people.some((p) => p.id === value) ? (
              <option value={value}>{t('picker.chosen')}</option>
            ) : null}
          </select>
        </Field>
      </div>
      {query.isSuccess && people.length === 0 ? (
        <p className="text-sm text-fg-muted">{t('picker.none')}</p>
      ) : null}
      {canManage && !adding ? (
        <Button variant="secondary" onClick={() => setAdding(true)}>
          {t('picker.add')}
        </Button>
      ) : null}
      {adding ? (
        <div className="space-y-1.5 rounded-card border border-border bg-surface-muted p-2">
          <p className="text-sm font-medium">{t('picker.addTitle')}</p>
          <FormError message={addError} />
          <div className="grid gap-2 sm:grid-cols-2">
            <TextInput
              id={`${id}-new-name`}
              label={t('fields.name')}
              value={name}
              onChange={setName}
              error={nameError}
              maxLength={INVESTOR_LIMITS.name}
              required
            />
            <TextInput
              id={`${id}-new-phone`}
              label={t('fields.phone')}
              hint={t('fields.phoneHint')}
              value={phone}
              onChange={setPhone}
              error={phoneError}
              maxLength={INVESTOR_LIMITS.phone}
              type="tel"
              inputMode="tel"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Button
              onClick={() => void add()}
              disabled={create.isPending}
              aria-busy={create.isPending}
            >
              {create.isPending ? t('picker.adding') : t('picker.addConfirm')}
            </Button>
            <Button
              variant="secondary"
              onClick={() => setAdding(false)}
              disabled={create.isPending}
            >
              {t('picker.cancel')}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
