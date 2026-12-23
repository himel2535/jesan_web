'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState, type FormEvent } from 'react';
import { newIdempotencyKey } from '@/core/approvals/api';
import { useErrorMessage } from '@/core/api/field-errors';
import { Button } from '@/core/ui/button';
import { FormActions, FormCard, FormPanel, FormSection } from '@/core/ui/form-layout';
import { TextInput } from '../master-data/shared/fields';
import { FormError } from '../master-data/shared/states';
import { useCreateInvestor, useUpdateInvestor } from './api';
import { INVESTOR_LIMITS, type Investor, type InvestorPatch } from './types';

type Errors = Record<string, string | undefined>;

/** The text the owner may change, as the strings the form holds. */
const textOf = (value: string | null) => value ?? '';

/**
 * Add an investor, or edit one (`capital.manage`). An investor is a record only: a name, and
 * optionally a phone, an address and a note. On edit only the fields that changed are sent, and
 * an emptied optional field is sent as `null` to clear it. Turning an investor off is a separate,
 * confirmed action on its page, because it needs a reason.
 */
export function InvestorForm({
  slug,
  businessId,
  investor,
}: {
  slug: string;
  businessId: string;
  /** Present when editing. */
  investor?: Investor;
}) {
  const t = useTranslations('dealership.capital.investors');
  const tc = useTranslations('dealership.common');
  const id = useId();
  const router = useRouter();
  const errorMessage = useErrorMessage();
  const create = useCreateInvestor(slug, businessId);
  const update = useUpdateInvestor(slug, businessId);
  const [idempotencyKey] = useState(newIdempotencyKey);
  const inFlight = useRef(false);

  const [name, setName] = useState(investor?.name ?? '');
  const [phone, setPhone] = useState(textOf(investor?.phone ?? null));
  const [address, setAddress] = useState(textOf(investor?.address ?? null));
  const [note, setNote] = useState(textOf(investor?.note ?? null));
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const base = `/b/${encodeURIComponent(slug)}/capital/investors`;

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;
    const found: Errors = {};
    if (name.trim().length < 2) found.name = t('picker.nameRequired');
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;

    inFlight.current = true;
    try {
      if (investor?.id) {
        const patch: InvestorPatch = {};
        if (name.trim() !== investor.name) patch.name = name.trim();
        if (phone.trim() !== textOf(investor.phone)) patch.phone = phone.trim() || null;
        if (address.trim() !== textOf(investor.address)) patch.address = address.trim() || null;
        if (note.trim() !== textOf(investor.note)) patch.note = note.trim() || null;
        if (Object.keys(patch).length === 0) {
          router.push(`${base}/${investor.id}`);
          return;
        }
        await update.mutateAsync({ id: investor.id, patch });
        router.push(`${base}/${investor.id}?saved=updated`);
      } else {
        const saved = await create.mutateAsync({
          input: {
            name: name.trim(),
            ...(phone.trim() ? { phone: phone.trim() } : {}),
            ...(address.trim() ? { address: address.trim() } : {}),
            ...(note.trim() ? { note: note.trim() } : {}),
          },
          idempotencyKey,
        });
        router.push(`${base}/${saved.id ?? ''}?saved=created`);
      }
    } catch (cause) {
      const split = errorMessage.split(cause, ['name', 'phone', 'address', 'note']);
      setErrors(split.fields);
      setFormError(split.form);
      inFlight.current = false;
    }
  };

  const fid = (key: string) => `${id}-${key}`;
  const pending = create.isPending || update.isPending;

  return (
    <FormCard onSubmit={onSubmit}>
      <FormError message={formError} />
      <FormPanel>
        <FormSection>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <TextInput
              id={fid('name')}
              label={t('fields.name')}
              value={name}
              onChange={setName}
              error={errors.name}
              maxLength={INVESTOR_LIMITS.name}
              required
            />
            <TextInput
              id={fid('phone')}
              label={t('fields.phone')}
              hint={t('fields.phoneHint')}
              value={phone}
              onChange={setPhone}
              error={errors.phone}
              maxLength={INVESTOR_LIMITS.phone}
              type="tel"
              inputMode="tel"
            />
            <TextInput
              id={fid('address')}
              label={t('fields.address')}
              value={address}
              onChange={setAddress}
              error={errors.address}
              maxLength={INVESTOR_LIMITS.address}
            />
            <TextInput
              id={fid('note')}
              label={t('fields.note')}
              value={note}
              onChange={setNote}
              error={errors.note}
              maxLength={INVESTOR_LIMITS.note}
            />
          </div>
        </FormSection>
      </FormPanel>
      <FormActions>
        <Button type="submit" size="lg" disabled={pending} aria-busy={pending}>
          {pending ? tc('saving') : tc('save')}
        </Button>
        <Button variant="secondary" size="lg" onClick={() => router.back()} disabled={pending}>
          {tc('cancel')}
        </Button>
      </FormActions>
    </FormCard>
  );
}
