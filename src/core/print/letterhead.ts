'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import { apiFetch } from '@/core/api/client';
import { createModuleKeys } from '@/core/api/query-keys';
import { useCurrentBusiness } from '@/core/auth/session-context';
import { localizedName } from '@/core/auth/types';

/**
 * The head a business prints on its documents, as `GET settings/letterhead` returns it
 * (docs/API.md §8). Every business keeps its own, so the invoice of one trading entity
 * never carries the head of another. Every line may be unset; a business that has set
 * none prints its own name alone.
 */
export interface Letterhead {
  tradeNameEn: string | null;
  tradeNameBn: string | null;
  proprietorEn: string | null;
  proprietorBn: string | null;
  taglineEn: string | null;
  taglineBn: string | null;
  distributorEn: string | null;
  distributorBn: string | null;
  addressEn: string | null;
  addressBn: string | null;
  phones: string[];
}

export const EMPTY_LETTERHEAD: Letterhead = {
  tradeNameEn: null,
  tradeNameBn: null,
  proprietorEn: null,
  proprietorBn: null,
  taglineEn: null,
  taglineBn: null,
  distributorEn: null,
  distributorBn: null,
  addressEn: null,
  addressBn: null,
  phones: [],
};

/** Keys: ['print', businessId, 'letterhead'] (CLAUDE.md §9.2). */
export const printKeys = createModuleKeys('print');

export const letterheadPath = (slug: string) =>
  `/b/${encodeURIComponent(slug)}/settings/letterhead`;

/**
 * The business's printed head. Read by anyone who may print, so no permission is checked
 * here — the API lets every member of the business read it. It changes about never, so it
 * is held for the session rather than refetched for each sheet.
 */
export function useLetterhead(slug: string, businessId: string, enabled = true) {
  return useQuery({
    queryKey: printKeys.entity(businessId, 'letterhead'),
    queryFn: ({ signal }) => apiFetch<Letterhead>(letterheadPath(slug), { signal }),
    enabled: enabled && Boolean(slug) && Boolean(businessId),
    staleTime: Infinity,
    gcTime: Infinity,
  });
}

/** One head in the reader's language: the Bangla line when there is one, else the English. */
export interface LetterheadLines {
  tradeName: string | null;
  proprietor: string | null;
  tagline: string | null;
  distributor: string | null;
  address: string | null;
  phones: string[];
  /** False when the business has set nothing: the sheet then prints its name alone. */
  any: boolean;
}

export function letterheadLines(head: Letterhead | undefined, locale: string): LetterheadLines {
  const pick = (en: string | null, bn: string | null) =>
    locale === 'bn' ? (bn ?? en) : (en ?? bn);
  const lines = {
    tradeName: pick(head?.tradeNameEn ?? null, head?.tradeNameBn ?? null),
    proprietor: pick(head?.proprietorEn ?? null, head?.proprietorBn ?? null),
    tagline: pick(head?.taglineEn ?? null, head?.taglineBn ?? null),
    distributor: pick(head?.distributorEn ?? null, head?.distributorBn ?? null),
    address: pick(head?.addressEn ?? null, head?.addressBn ?? null),
    phones: head?.phones ?? [],
  };
  return {
    ...lines,
    any:
      Object.values(lines).some((value) => typeof value === 'string' && value !== '') ||
      lines.phones.length > 0,
  };
}

/**
 * The head of the business the user is in, ready to print: its own lines when it has them,
 * and its name as the heading either way (a business that has set no trade name prints the
 * name it is known by). Returns nothing to print while the head is still loading, so a
 * half-drawn head never reaches the printer.
 */
export function useCurrentLetterhead(): { lines: LetterheadLines; isPending: boolean } {
  const locale = useLocale();
  const business = useCurrentBusiness();
  const query = useLetterhead(business?.slug ?? '', business?.id ?? '', Boolean(business));
  const lines = letterheadLines(query.data, locale);
  const fallbackName = business ? localizedName(business, locale) : null;
  return {
    lines: { ...lines, tradeName: lines.tradeName ?? fallbackName },
    isPending: Boolean(business) && query.isPending,
  };
}

/** What `PUT settings/letterhead` takes: the whole head, every line optional. */
export type LetterheadInput = Letterhead;

/**
 * Saves the whole head (`PUT`, docs/API.md §8) and refreshes only this business's head, so
 * the next sheet prints the new one without touching anything else in the cache.
 */
export function useSaveLetterhead(slug: string, businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: LetterheadInput) =>
      apiFetch<Letterhead>(letterheadPath(slug), { method: 'PUT', body: input }),
    onSuccess: (saved) => {
      queryClient.setQueryData(printKeys.entity(businessId, 'letterhead'), saved);
      return queryClient.invalidateQueries({
        queryKey: printKeys.entity(businessId, 'letterhead'),
      });
    },
  });
}
