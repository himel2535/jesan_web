'use client';

import { useTranslations } from 'next-intl';
import { useId, useState, type FormEvent } from 'react';
import { useErrorMessage } from '@/core/api/field-errors';
import {
  EMPTY_LETTERHEAD,
  useLetterhead,
  useSaveLetterhead,
  type Letterhead,
} from '@/core/print/letterhead';
import { Button } from '@/core/ui/button';
import { FormActions, FormCard, FormPanel, FormSection } from '@/core/ui/form-layout';
import { Skeleton } from '@/core/ui/skeleton';
import { describedBy, Field, inputClass } from '@/core/ui/text-field';
import { useToast } from '@/core/ui/toast';
import { MAX_LETTERHEAD_PHONES, letterheadFromForm, type LetterheadForm } from './letterhead-form';

/** The one field name the API reports errors against that is not a plain text line. */
const FIELDS = [
  'tradeNameEn',
  'tradeNameBn',
  'proprietorEn',
  'proprietorBn',
  'taglineEn',
  'taglineBn',
  'distributorEn',
  'distributorBn',
  'addressEn',
  'addressBn',
  'phones',
] as const;

type FieldName = (typeof FIELDS)[number];

/** Each line of the head, in the order it prints, with the two languages side by side. */
const ROWS = [
  { key: 'tradeName', en: 'tradeNameEn', bn: 'tradeNameBn' },
  { key: 'proprietor', en: 'proprietorEn', bn: 'proprietorBn' },
  { key: 'tagline', en: 'taglineEn', bn: 'taglineBn' },
  { key: 'distributor', en: 'distributorEn', bn: 'distributorBn' },
  { key: 'address', en: 'addressEn', bn: 'addressBn' },
] as const;

/**
 * Settings → Letterhead: what this business prints at the head of its invoices, vouchers and
 * reports, line by line, in both languages. Only the owner reaches this page (`settings.manage`
 * is checked by the route and again by the API); everything saves in one `PUT`, so what the
 * form shows is exactly what prints.
 */
export function LetterheadSection({ slug, businessId }: { slug: string; businessId: string }) {
  const t = useTranslations('settings.letterhead');
  const query = useLetterhead(slug, businessId);
  if (query.isPending) {
    return (
      <div aria-busy="true" className="space-y-1.5">
        {Array.from({ length: 7 }, (_, i) => (
          <Skeleton key={i} className="h-11 w-full" />
        ))}
      </div>
    );
  }
  if (query.isError) {
    return (
      <div role="alert" className="space-y-1.5 rounded-card border border-border p-3 text-center">
        <p className="text-fg">{t('loadError')}</p>
        <Button variant="secondary" onClick={() => void query.refetch()}>
          {t('retry')}
        </Button>
      </div>
    );
  }
  return <LetterheadEditor slug={slug} businessId={businessId} head={query.data} />;
}

function LetterheadEditor({
  slug,
  businessId,
  head,
}: {
  slug: string;
  businessId: string;
  head: Letterhead;
}) {
  const t = useTranslations('settings.letterhead');
  const toast = useToast();
  const { split } = useErrorMessage();
  const id = useId();
  const save = useSaveLetterhead(slug, businessId);
  // The form starts from the saved head and, after a save, is set from what the API kept —
  // so what the boxes show is always what the paper will carry.
  const [form, setForm] = useState<LetterheadForm>(() => formOf(head));
  const [errors, setErrors] = useState<{
    fields: Partial<Record<FieldName, string>>;
    form: string | null;
  }>({ fields: {}, form: null });

  const set = (key: keyof LetterheadForm, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (save.isPending) return;
    setErrors({ fields: {}, form: null });
    save.mutate(letterheadFromForm(form), {
      onSuccess: (saved) => {
        setForm(formOf(saved));
        toast.success(t('saved'));
      },
      onError: (error) => setErrors(split<FieldName>(error, FIELDS)),
    });
  };

  const fieldId = (name: string) => `${id}-${name}`;

  return (
    <FormCard onSubmit={onSubmit}>
      {errors.form ? (
        <p role="alert" className="rounded-card border border-danger p-1.5 text-sm text-danger">
          {errors.form}
        </p>
      ) : null}
      <FormPanel>
        <FormSection title={t('title')} description={t('description')} headingId={`${id}-heading`}>
          <div className="space-y-2">
            {ROWS.map((row) => (
              <div key={row.key} className="grid gap-2 sm:grid-cols-2">
                {(['en', 'bn'] as const).map((language) => {
                  const name = row[language];
                  const error = errors.fields[name];
                  return (
                    <Field
                      key={name}
                      id={fieldId(name)}
                      label={t(`fields.${row.key}.${language}`)}
                      error={error}
                    >
                      <input
                        id={fieldId(name)}
                        name={name}
                        className={inputClass}
                        value={form[name]}
                        maxLength={row.key === 'address' ? 200 : 160}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={describedBy(fieldId(name), { error: Boolean(error) })}
                        onChange={(event) => set(name, event.target.value)}
                      />
                    </Field>
                  );
                })}
              </div>
            ))}
          </div>
        </FormSection>
        <FormSection title={t('phonesTitle')} headingId={`${id}-phones`}>
          <div className="grid gap-2 sm:grid-cols-3">
            {Array.from({ length: MAX_LETTERHEAD_PHONES }, (_, index) => {
              const name = `phone${String(index)}` as keyof LetterheadForm;
              return (
                <Field
                  key={name}
                  id={fieldId(name)}
                  label={t('phoneLabel', { number: index + 1 })}
                  error={index === 0 ? errors.fields.phones : undefined}
                >
                  <input
                    id={fieldId(name)}
                    name={name}
                    inputMode="tel"
                    className={inputClass}
                    value={form[name]}
                    maxLength={32}
                    onChange={(event) => set(name, event.target.value)}
                  />
                </Field>
              );
            })}
          </div>
        </FormSection>
      </FormPanel>
      <FormActions>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? t('saving') : t('save')}
        </Button>
        <Button type="button" variant="secondary" onClick={() => setForm(formOf(head))}>
          {t('reset')}
        </Button>
      </FormActions>
    </FormCard>
  );
}

/** The saved head as the form holds it: never null, so every input stays controlled. */
function formOf(head: Letterhead | undefined): LetterheadForm {
  const value = head ?? EMPTY_LETTERHEAD;
  return {
    tradeNameEn: value.tradeNameEn ?? '',
    tradeNameBn: value.tradeNameBn ?? '',
    proprietorEn: value.proprietorEn ?? '',
    proprietorBn: value.proprietorBn ?? '',
    taglineEn: value.taglineEn ?? '',
    taglineBn: value.taglineBn ?? '',
    distributorEn: value.distributorEn ?? '',
    distributorBn: value.distributorBn ?? '',
    addressEn: value.addressEn ?? '',
    addressBn: value.addressBn ?? '',
    phone0: value.phones[0] ?? '',
    phone1: value.phones[1] ?? '',
    phone2: value.phones[2] ?? '',
    phone3: value.phones[3] ?? '',
    phone4: value.phones[4] ?? '',
  };
}
