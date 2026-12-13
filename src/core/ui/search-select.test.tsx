import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expectNoA11yViolations, renderWithIntl } from '../../../test/utils';
import { SearchSelect } from './search-select';

const ALL = Array.from({ length: 25 }, (_, i) => ({ id: `i${i + 1}`, name: `Item ${i + 1}` }));

/** A stand-in for the server: ten rows a page, filtered by the search text. */
function Harness({
  onPick = () => {},
  onSearch = () => {},
  disabledId,
}: {
  onPick?: (id: string) => void;
  onSearch?: (text: string) => void;
  disabledId?: string;
}) {
  const [search, setSearch] = useState('');
  const [pages, setPages] = useState(1);
  const matching = ALL.filter((i) => i.name.toLowerCase().includes(search.toLowerCase()));
  return (
    <SearchSelect
      label="Customer"
      hint="Type to search."
      placeholder="Choose one"
      searchPlaceholder="Search"
      items={matching.slice(0, pages * 10)}
      getKey={(i) => i.id}
      renderItem={(i) => i.name}
      isDisabled={(i) => i.id === disabledId}
      onSelect={(i) => onPick(i.id)}
      onSearch={(text) => {
        setSearch(text);
        setPages(1);
        onSearch(text);
      }}
      isLoading={false}
      hasMore={pages * 10 < matching.length}
      isLoadingMore={false}
      onLoadMore={() => setPages((p) => p + 1)}
      emptyText="Nothing matches."
      loadingText="Loading…"
    />
  );
}

// jsdom has no layout: say the list is taller than its box, so only scrolling asks for more.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(1000);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400);
});
afterEach(() => vi.restoreAllMocks());

function scrollToEnd() {
  const list = screen.getByRole('listbox');
  list.scrollTop = 600;
  fireEvent.scroll(list);
}

describe('<SearchSelect>', () => {
  it('opens on click and shows the first ten', async () => {
    renderWithIntl(<Harness />);
    const box = screen.getByRole('combobox', { name: 'Customer' });
    expect(box).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(box);
    expect(box).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('option')).toHaveLength(10);
  });

  it('loads the next ten when the list is scrolled to its end, so every item is reachable', async () => {
    renderWithIntl(<Harness />);
    await userEvent.click(screen.getByRole('combobox', { name: 'Customer' }));
    scrollToEnd();
    expect(await screen.findAllByRole('option')).toHaveLength(20);
    scrollToEnd();
    expect(await screen.findByRole('option', { name: 'Item 25' })).toBeInTheDocument();
    expect(screen.getAllByRole('option')).toHaveLength(25);
  });

  it('searches on the server after a pause and shows the empty text', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onSearch = vi.fn();
    renderWithIntl(<Harness onSearch={onSearch} />);
    await userEvent.click(screen.getByRole('combobox', { name: 'Customer' }));
    await userEvent.type(screen.getByRole('searchbox', { name: 'Customer' }), 'Item 2');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(onSearch).toHaveBeenLastCalledWith('Item 2');
    expect(screen.getAllByRole('option')).toHaveLength(7); // Item 2, 20–25
    await userEvent.clear(screen.getByRole('searchbox', { name: 'Customer' }));
    await userEvent.type(screen.getByRole('searchbox', { name: 'Customer' }), 'zzz');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(screen.getByText('Nothing matches.')).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('works from the keyboard: arrows move, Enter picks, Escape closes', async () => {
    const onPick = vi.fn();
    renderWithIntl(<Harness onPick={onPick} />);
    const box = screen.getByRole('combobox', { name: 'Customer' });
    await userEvent.click(box);
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    const search = screen.getByRole('searchbox', { name: 'Customer' });
    expect(search).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: 'Item 3' }).id,
    );
    await userEvent.keyboard('{Enter}');
    expect(onPick).toHaveBeenCalledWith('i3');
    expect(box).toHaveAttribute('aria-expanded', 'false');
    expect(box).toHaveFocus();

    await userEvent.click(box);
    await userEvent.keyboard('{Escape}');
    expect(box).toHaveAttribute('aria-expanded', 'false');
  });

  it('does not pick a disabled item', async () => {
    const onPick = vi.fn();
    renderWithIntl(<Harness onPick={onPick} disabledId="i1" />);
    await userEvent.click(screen.getByRole('combobox', { name: 'Customer' }));
    const first = screen.getByRole('option', { name: 'Item 1' });
    expect(first).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(first);
    expect(onPick).not.toHaveBeenCalled();
  });

  it('has no accessibility violations, closed or open', async () => {
    const { container } = renderWithIntl(<Harness />);
    await expectNoA11yViolations(container);
    await userEvent.click(screen.getByRole('combobox', { name: 'Customer' }));
    await expectNoA11yViolations(container);
  });
});
