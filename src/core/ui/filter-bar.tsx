'use client';

import { ChevronDown, EllipsisVertical, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type InputHTMLAttributes,
  type RefObject,
  type ReactNode,
} from 'react';
import { useFormat } from '@/core/i18n/use-format';
import { cn } from './cn';
import { Dropdown } from './dropdown';
import { inputClass } from './text-field';
import { useKnownIsDesktop } from './use-media-query';

/** A filter that is on, as the chip under the phone toolbar shows it. */
export interface FilterChip {
  label: string;
  value: string;
  onClear: () => void;
}

interface ChipRegistry {
  set: (id: string, chip: FilterChip | null) => void;
}

const ChipContext = createContext<ChipRegistry | null>(null);

/**
 * Tells the surrounding `FilterBar` that this filter is on (a chip, counted on the Filters button)
 * or off (`null`). Outside a FilterBar it does nothing, so a field can be used anywhere.
 */
export function useFilterChip(chip: FilterChip | null) {
  const registry = useContext(ChipContext);
  const id = useId();
  const onClearRef = useRef(chip?.onClear);
  useEffect(() => {
    onClearRef.current = chip?.onClear;
  });
  const label = chip?.label;
  const value = chip?.value;
  useEffect(() => {
    if (!registry) return;
    registry.set(
      id,
      label !== undefined && value !== undefined
        ? { label, value, onClear: () => onClearRef.current?.() }
        : null,
    );
  }, [registry, id, label, value]);
  useEffect(() => () => registry?.set(id, null), [registry, id]);
}

/** The page's main "New …" action: a button in the bar on desktop, a floating button on phones. */
export type CreateAction = { label: string } & (
  { href: string; onClick?: undefined } | { onClick: () => void; href?: undefined }
);

const primaryButton =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium whitespace-nowrap text-primary-fg hover:opacity-90';

/**
 * Every list page's one toolbar. Desktop: search, filters and buttons in one bordered line (two at
 * most). Phones: one line with the search, a "Filters" button (with how many are on) and a "⋯"
 * menu for the other buttons; the filters open in a sheet from the bottom, the filters that are on
 * show as chips on a second line (only then), and "New …" floats at the bottom corner.
 *
 * The filters are drawn once, in a <dialog> that CSS lays out inline from `md` up, so a phone never
 * paints the long desktop row first and nothing is drawn twice.
 */
export function FilterBar({
  search,
  children,
  action,
  create,
  onClearAll,
  className,
}: {
  /** The search box (`SearchField`), always on the first line. */
  search?: ReactNode;
  /** The filter fields (`FilterSelect`, `FilterDate`, …). */
  children?: ReactNode;
  /** The page's other buttons (print, manage …). */
  action?: ReactNode;
  create?: CreateAction | null;
  /**
   * "Clear all" in the sheet and after the chips, in one URL change (clearing chip by chip would
   * keep only the last change). Without it there is no "Clear all", only each chip's ✕.
   */
  onClearAll?: () => void;
  className?: string;
}) {
  const t = useTranslations('common.filters');
  const isDesktop = useKnownIsDesktop();
  const [chips, setChips] = useState<[string, FilterChip][]>([]);
  const [open, setOpen] = useState(false);
  const titleId = useId();

  const registry = useMemo<ChipRegistry>(
    () => ({
      set: (id, chip) =>
        setChips((current) => {
          const index = current.findIndex(([key]) => key === id);
          if (!chip) return index < 0 ? current : current.filter(([key]) => key !== id);
          const old = index < 0 ? undefined : current[index]?.[1];
          if (old && old.label === chip.label && old.value === chip.value) return current;
          const next = [...current];
          if (index < 0) next.push([id, chip]);
          else next[index] = [id, chip];
          return next;
        }),
    }),
    [],
  );

  const hasFilters = Boolean(children);
  const count = chips.length;
  const phone = isDesktop !== true;
  const desktop = isDesktop !== false;
  const sheetOpen = open && phone;
  const sheetRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  useSheet(sheetOpen, sheetRef, toggleRef, () => setOpen(false));

  return (
    <ChipContext.Provider value={registry}>
      <div
        data-filter-bar
        className={cn(
          'md:rounded-card md:border md:border-border md:bg-surface md:p-2 md:shadow-sm',
          className,
        )}
      >
        <div className="flex items-center gap-2 md:flex-wrap md:items-end md:gap-y-2">
          {search ? (
            <div className={cn('min-w-0 flex-1', hasFilters && 'md:w-72 md:flex-none')}>
              {search}
            </div>
          ) : null}
          {hasFilters && phone ? (
            <button
              ref={toggleRef}
              type="button"
              aria-haspopup="dialog"
              aria-expanded={open}
              aria-label={count ? t('buttonWithCount', { count }) : t('button')}
              onClick={() => setOpen(true)}
              className={cn(
                'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium md:hidden',
                count
                  ? 'border-primary bg-tint-sky text-fg'
                  : 'border-field-border bg-field text-fg hover:bg-surface-muted',
              )}
            >
              <SlidersHorizontal aria-hidden className="size-4" />
              {t('button')}
              {count ? (
                <span
                  aria-hidden
                  className="inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs leading-5 font-semibold text-primary-fg"
                >
                  {count}
                </span>
              ) : null}
            </button>
          ) : null}
          {hasFilters ? (
            /*
             * One element for every screen, so the fields are never mounted twice (that would ask
             * for their options twice): inline from `md` up (`contents`), on phones a sheet from the
             * bottom while open and nothing while closed.
             */
            <div
              ref={sheetRef}
              role={sheetOpen ? 'dialog' : undefined}
              aria-modal={sheetOpen ? true : undefined}
              aria-labelledby={sheetOpen ? titleId : undefined}
              tabIndex={sheetOpen ? -1 : undefined}
              className={cn(
                'md:contents',
                sheetOpen
                  ? 'fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col overflow-y-auto overscroll-contain rounded-t-2xl border-t border-border bg-surface text-fg shadow-glass'
                  : 'max-md:hidden',
              )}
            >
              {sheetOpen ? (
                <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2">
                  <h2 id={titleId} className="text-base font-semibold">
                    {t('title')}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label={t('close')}
                    className="inline-flex size-10 items-center justify-center rounded-lg hover:bg-surface-muted"
                  >
                    <X aria-hidden className="size-5" />
                  </button>
                </div>
              ) : null}
              <div className={cn('md:contents', sheetOpen && 'px-4 py-3')}>
                <div
                  data-filter-fields
                  // Desktop: `contents`, so the fields join the bar's row beside the search and
                  // the buttons.
                  className="flex flex-col gap-3 md:contents"
                >
                  {children}
                </div>
              </div>
              {sheetOpen ? (
                <div className="sticky bottom-0 mt-auto flex gap-2 border-t border-border bg-surface px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
                  {onClearAll ? (
                    <button
                      type="button"
                      disabled={!count}
                      onClick={onClearAll}
                      className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-border px-4 text-sm font-medium hover:bg-surface-muted disabled:opacity-50"
                    >
                      {t('clearAll')}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className={cn(primaryButton, 'min-h-11 flex-1')}
                  >
                    {t('show')}
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
          {(action || create) && desktop ? (
            <div
              className={cn(
                'ml-auto shrink-0 items-center gap-2 md:flex md:flex-wrap',
                isDesktop ? 'flex flex-wrap' : 'hidden',
              )}
            >
              {action}
              {create ? <CreateButton create={create} /> : null}
            </div>
          ) : null}
          {action && phone ? (
            <Dropdown
              label={t('more')}
              className={cn('shrink-0 md:hidden', !search && 'ml-auto')}
              triggerClassName="size-11 justify-center border border-field-border bg-field"
              panelClassName="w-60"
              trigger={<EllipsisVertical aria-hidden className="size-5" />}
            >
              {(close) => (
                <div
                  onClick={(e) => {
                    if ((e.target as HTMLElement).closest('a,button')) close();
                  }}
                  className="flex flex-col gap-1 [&>*]:w-full [&>*]:justify-start"
                >
                  {action}
                </div>
              )}
            </Dropdown>
          ) : null}
        </div>
        {phone && count ? (
          <div className="mt-2 flex [scrollbar-width:none] items-center gap-1.5 overflow-x-auto md:hidden">
            {chips.map(([id, chip]) => (
              <button
                key={id}
                type="button"
                onClick={chip.onClear}
                aria-label={t('remove', { label: chip.label, value: chip.value })}
                className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full border border-border bg-surface py-1 pr-2 pl-3 text-[13px] whitespace-nowrap text-fg"
              >
                <span className="text-fg-muted">{chip.label}:</span>
                <span className="max-w-40 truncate font-medium">{chip.value}</span>
                <X aria-hidden className="size-3.5 text-fg-muted" />
              </button>
            ))}
            {count > 1 && onClearAll ? (
              <button
                type="button"
                onClick={onClearAll}
                className="inline-flex min-h-9 shrink-0 items-center px-2 text-[13px] font-medium whitespace-nowrap text-fg underline"
              >
                {t('clearAll')}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      {sheetOpen ? (
        <div
          aria-hidden
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
        />
      ) : null}
      {create && phone ? <FloatingCreate create={create} /> : null}
    </ChipContext.Provider>
  );
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * A modal sheet without <dialog> (the fields inside must never be mounted twice): while open, focus
 * moves in and stays in (Tab wraps), Esc closes, the page behind does not scroll, and on closing
 * focus returns to the button that opened it.
 */
function useSheet(
  open: boolean,
  sheetRef: RefObject<HTMLDivElement | null>,
  returnRef: RefObject<HTMLButtonElement | null>,
  onClose: () => void,
) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });
  useEffect(() => {
    const sheet = sheetRef.current;
    if (!open || !sheet) return;
    const returnTo = returnRef.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sheet.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = [...sheet.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === sheet)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !sheet.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = overflow;
      returnTo?.focus();
    };
  }, [open, sheetRef, returnRef]);
}

function CreateButton({ create }: { create: CreateAction }) {
  const content = (
    <>
      <Plus aria-hidden className="size-4" />
      {create.label}
    </>
  );
  return create.href !== undefined ? (
    <Link href={create.href} prefetch={false} className={primaryButton}>
      {content}
    </Link>
  ) : (
    <button type="button" onClick={create.onClick} className={primaryButton}>
      {content}
    </button>
  );
}

/**
 * Phones: "New …" floats above the bottom corner, in reach of the thumb. `data-fab` gives the page
 * room at its foot (globals.css), so the button never covers the last card or the pager.
 */
function FloatingCreate({ create }: { create: CreateAction }) {
  const className =
    'fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 inline-flex min-h-12 items-center gap-2 rounded-full bg-primary pr-5 pl-4 text-sm font-semibold text-primary-fg shadow-glass md:hidden print:hidden';
  const content = (
    <>
      <Plus aria-hidden className="size-5" />
      {create.label}
    </>
  );
  return (
    <>
      {create.href !== undefined ? (
        <Link href={create.href} prefetch={false} className={className} data-fab>
          {content}
        </Link>
      ) : (
        <button type="button" onClick={create.onClick} className={className} data-fab>
          {content}
        </button>
      )}
    </>
  );
}

/** The look of a filter box with its label inside (for a field this file has no component for). */
export const fieldInput = cn(inputClass, 'min-h-12 pt-[1.1rem] pb-0.5 text-[15px] md:text-sm');
export const fieldLabel =
  'pointer-events-none absolute top-1 left-3 z-[1] max-w-[calc(100%-2.5rem)] truncate text-[11px] leading-4 font-medium text-fg-muted';

/**
 * A filter's select with its label inside the box (one row on desktop, full width in the phone
 * sheet). When it differs from `defaultValue` it is a chip, worded as the chosen option reads.
 */
export function FilterSelect({
  label,
  value,
  onChange,
  defaultValue = '',
  children,
  id,
  className,
  chip = true,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** The "all" value; the filter is off at it. */
  defaultValue?: string;
  /** `false` when the select stays in view on phones (in the `search` slot): no chip needed. */
  chip?: boolean;
  /** The <option>s (and <optgroup>s). */
  children: ReactNode;
  id?: string;
  className?: string;
}) {
  const ownId = useId();
  const fieldId = id ?? ownId;
  const ref = useRef<HTMLSelectElement>(null);
  const [text, setText] = useState('');
  // The chosen option's words, read again when the value or the options change (they may arrive
  // later than the value from the URL).
  useEffect(() => {
    setText(ref.current?.selectedOptions[0]?.text ?? '');
  }, [value, children]);
  useFilterChip(
    chip && value !== defaultValue && text
      ? { label, value: text, onClear: () => onChange(defaultValue) }
      : null,
  );
  return (
    <div className={cn('relative min-w-0 md:w-44', className)}>
      <label htmlFor={fieldId} className={fieldLabel}>
        {label}
      </label>
      <select
        ref={ref}
        id={fieldId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={fieldInput}
      >
        {children}
      </select>
    </div>
  );
}

/** A date filter (YYYY-MM-DD) with its label inside the box; a chip when set. */
export function FilterDate({
  label,
  value,
  onChange,
  min,
  max,
  id,
  className,
  chip = true,
}: {
  label: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  min?: string;
  max?: string;
  id?: string;
  className?: string;
  /** False for a date that is always set and shown on the first line, so no chip repeats it. */
  chip?: boolean;
}) {
  const format = useFormat();
  const ownId = useId();
  const fieldId = id ?? ownId;
  useFilterChip(
    chip && value
      ? {
          label,
          value: format.date(`${value}T12:00:00Z`),
          onClear: () => onChange(undefined),
        }
      : null,
  );
  return (
    <div className={cn('relative min-w-0 md:w-40', className)}>
      <label htmlFor={fieldId} className={fieldLabel}>
        {label}
      </label>
      <input
        id={fieldId}
        type="date"
        value={value ?? ''}
        min={min}
        max={max}
        onChange={(e) => onChange(e.target.value || undefined)}
        className={fieldInput}
      />
    </div>
  );
}

/**
 * A filter whose value is picked in a search panel (a customer, a product): a box like the others
 * with the label inside. Nothing chosen: a button that opens the panel (the page draws the panel,
 * full width, after it). Chosen: the name with a ✕ to clear it, and a chip.
 */
export function FilterPicker({
  label,
  emptyText,
  chosen,
  open,
  onToggle,
  onClear,
  clearLabel,
  id,
  className,
}: {
  label: string;
  /** What the box says when nothing is chosen ("All customers"). */
  emptyText: string;
  /** The chosen record's name; `undefined` when the filter is off. */
  chosen: string | undefined;
  open: boolean;
  onToggle: () => void;
  onClear: () => void;
  clearLabel: string;
  id?: string;
  className?: string;
}) {
  useFilterChip(chosen !== undefined ? { label, value: chosen, onClear } : null);
  if (chosen !== undefined) {
    return (
      <div className={cn('relative min-w-0 md:w-52', className)}>
        <span className={fieldLabel}>{label}</span>
        <span className={cn(fieldInput, 'flex items-center truncate pr-11')}>{chosen}</span>
        <button
          type="button"
          onClick={onClear}
          aria-label={clearLabel}
          className="absolute top-1/2 right-1 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-lg text-fg-muted hover:bg-surface-muted hover:text-fg"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
    );
  }
  return (
    <button
      id={id}
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className={cn(fieldInput, 'relative flex min-w-0 items-center text-left md:w-52', className)}
    >
      <span className={fieldLabel}>{label}</span>
      <span className="min-w-0 flex-1 truncate">{emptyText}</span>
      <ChevronDown aria-hidden className="size-4 shrink-0 text-fg-muted" />
    </button>
  );
}

/**
 * A labelled box for a filter that is not a select or a date (a picker button): the same height
 * and inside label as the others. Register its chip with `useFilterChip`.
 */
export function FilterSlot({
  label,
  htmlFor,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('min-w-0', className)}>
      {htmlFor ? (
        <label htmlFor={htmlFor} className="sr-only">
          {label}
        </label>
      ) : null}
      {children}
    </div>
  );
}

/**
 * The search box of a list: a magnifier, the hint as placeholder and the label for screen readers
 * only, so it fits the first line on a phone.
 */
export function SearchField({
  label,
  className,
  ...props
}: { label: string; className?: string } & Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'className'
>) {
  const ownId = useId();
  const fieldId = props.id ?? ownId;
  return (
    <div className={cn('relative', className)}>
      <label htmlFor={fieldId} className="sr-only">
        {label}
      </label>
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
      />
      <input
        {...props}
        id={fieldId}
        type="search"
        className={cn(inputClass, 'min-h-11 pl-9 text-[15px] md:min-h-12 md:text-sm')}
      />
    </div>
  );
}
