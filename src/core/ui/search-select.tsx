'use client';

import { ChevronDown, Search } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from './cn';
import { inputClass } from './text-field';

export interface SearchSelectProps<T> {
  /** Visible label (above the field). */
  label: string;
  hint?: string;
  /** Shown on the closed field. */
  placeholder: string;
  searchPlaceholder: string;
  items: readonly T[];
  getKey: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  isDisabled?: (item: T) => boolean;
  onSelect: (item: T) => void;
  /** The debounced search text (300 ms). Empty = no search. */
  onSearch: (text: string) => void;
  /** First page on its way. */
  isLoading: boolean;
  /** More pages exist on the server: the next one loads when the list is scrolled to its end. */
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
  emptyText: string;
  loadingText: string;
  className?: string;
}

/**
 * A dropdown with a search box and a server-paginated list. It opens on click, filters on the
 * server while typing and loads the next page when the list is scrolled to the end, so every
 * record is reachable although the API sends ten at a time. ARIA combobox: the field is the
 * combobox, the options sit in a listbox, ↑ ↓ Enter Esc work, and the highlighted option is
 * announced through aria-activedescendant. No business names here.
 */
export function SearchSelect<T>({
  label,
  hint,
  placeholder,
  searchPlaceholder,
  items,
  getKey,
  renderItem,
  isDisabled,
  onSelect,
  onSearch,
  isLoading,
  hasMore,
  isLoadingMore,
  onLoadMore,
  emptyText,
  loadingText,
  className,
}: SearchSelectProps<T>) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const listId = `${id}-list`;
  // New results can be fewer than the highlighted row: never point past the end.
  const current = Math.min(active, Math.max(items.length - 1, 0));

  useEffect(() => {
    const timer = setTimeout(() => onSearch(text.trim()), 300);
    return () => clearTimeout(timer);
    // onSearch is a state setter in every caller; the text is what drives the timer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [open]);

  useEffect(() => {
    if (open) search.current?.focus();
  }, [open]);

  // A short list that does not fill the box cannot be scrolled: ask for the next page here.
  useEffect(() => {
    const el = list.current;
    if (open && el && hasMore && !isLoadingMore && el.scrollHeight <= el.clientHeight + 1) {
      onLoadMore();
    }
  }, [open, items.length, hasMore, isLoadingMore, onLoadMore]);

  const close = (refocus: boolean) => {
    setOpen(false);
    setText('');
    if (refocus) trigger.current?.focus();
  };

  const pick = (item: T) => {
    if (isDisabled?.(item)) return;
    onSelect(item);
    close(true);
  };

  const onScroll = () => {
    const el = list.current;
    if (el && hasMore && !isLoadingMore && el.scrollTop + el.clientHeight >= el.scrollHeight - 48) {
      onLoadMore();
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close(true);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = Math.min(current + 1, items.length - 1);
      setActive(next);
      if (next === items.length - 1) onScroll();
      document.getElementById(`${id}-opt-${next}`)?.scrollIntoView?.({ block: 'nearest' });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const next = Math.max(current - 1, 0);
      setActive(next);
      document.getElementById(`${id}-opt-${next}`)?.scrollIntoView?.({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const item = items[current];
      if (item) pick(item);
    }
  };

  return (
    <div ref={root} className={cn('relative space-y-1.5', className)}>
      <span id={`${id}-label`} className="block text-sm font-medium text-fg">
        {label}
      </span>
      <button
        ref={trigger}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-labelledby={`${id}-label`}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onClick={() => setOpen((v) => !v)}
        className={cn(inputClass, 'flex items-center justify-between gap-2 text-left')}
      >
        <span className="truncate text-fg-muted">{placeholder}</span>
        <ChevronDown aria-hidden className={cn('size-4 shrink-0', open && 'rotate-180')} />
      </button>
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-fg-muted">
          {hint}
        </p>
      ) : null}

      {open ? (
        <div
          onKeyDown={onKeyDown}
          className="absolute inset-x-0 z-30 mt-1 rounded-card border border-border bg-surface p-2 shadow-glass"
        >
          <div className="relative">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
            />
            <input
              ref={search}
              type="search"
              role="searchbox"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setActive(0);
              }}
              placeholder={searchPlaceholder}
              aria-label={label}
              aria-controls={listId}
              aria-activedescendant={items[current] ? `${id}-opt-${current}` : undefined}
              autoComplete="off"
              className={cn(inputClass, 'pl-9')}
            />
          </div>
          <ul
            ref={list}
            id={listId}
            role="listbox"
            aria-labelledby={`${id}-label`}
            aria-busy={isLoading || isLoadingMore}
            onScroll={onScroll}
            className="mt-2 max-h-72 space-y-0.5 overflow-y-auto"
          >
            {items.map((item, i) => {
              const disabled = isDisabled?.(item) ?? false;
              return (
                <li
                  key={getKey(item)}
                  id={`${id}-opt-${i}`}
                  role="option"
                  aria-selected={i === current}
                  aria-disabled={disabled || undefined}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(item)}
                  className={cn(
                    'flex min-h-11 items-center rounded-lg px-3 text-sm',
                    i === current && 'bg-surface-muted',
                    disabled ? 'cursor-not-allowed text-fg-muted' : 'cursor-pointer',
                  )}
                >
                  {renderItem(item)}
                </li>
              );
            })}
            {isLoading || isLoadingMore ? (
              <li role="presentation" className="px-3 py-2 text-sm text-fg-muted">
                {loadingText}
              </li>
            ) : null}
            {!isLoading && items.length === 0 ? (
              <li role="presentation" className="px-3 py-2 text-sm text-fg-muted">
                {emptyText}
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
