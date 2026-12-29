import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { expectNoA11yViolations, renderWithIntl } from '../../../test/utils';
import { FilterBar, FilterDate, FilterPicker, FilterSelect, SearchField } from './filter-bar';

/** Phones: matchMedia says the desktop query does not match. */
function asPhone() {
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: false,
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

afterEach(() => vi.unstubAllGlobals());

function Bar({ onClearAll, withAction = true }: { onClearAll?: () => void; withAction?: boolean }) {
  const [status, setStatus] = useState('void');
  const [from, setFrom] = useState<string | undefined>('2026-12-01');
  return (
    <FilterBar
      search={<SearchField label="Search" placeholder="Name or code" />}
      action={withAction ? <button type="button">Print</button> : undefined}
      create={{ label: 'New order', href: '/b/x/sales/new' }}
      onClearAll={onClearAll}
    >
      <FilterSelect label="Status" value={status} onChange={setStatus}>
        <option value="">All</option>
        <option value="void">Void</option>
      </FilterSelect>
      <FilterDate label="From" value={from} onChange={setFrom} />
    </FilterBar>
  );
}

describe('<FilterBar> on desktop', () => {
  it('lays the fields, the buttons and "New" out in the bar; no sheet, chips or floating button', async () => {
    const { container } = renderWithIntl(<Bar />);
    expect(screen.getByRole('searchbox', { name: 'Search' })).toBeInTheDocument();
    expect(screen.getByLabelText('Status')).toHaveValue('void');
    expect(screen.getByLabelText('From')).toHaveValue('2026-12-01');
    expect(screen.getByRole('button', { name: 'Print' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'New order' })).toHaveAttribute(
      'href',
      '/b/x/sales/new',
    );
    expect(screen.queryByRole('button', { name: /^Filters/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Remove filter/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(container.querySelector('[data-fab]')).toBeNull();
    await expectNoA11yViolations(container);
  });
});

describe('<FilterBar> on a phone', () => {
  it('one line: search, "Filters" with how many are on, "⋯" for the other buttons', async () => {
    asPhone();
    renderWithIntl(<Bar />);
    expect(screen.getByRole('searchbox', { name: 'Search' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Filters, 2 on' })).toBeInTheDocument();
    // The other buttons wait in the "More actions" menu.
    expect(screen.queryByRole('button', { name: 'Print' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'More actions' }));
    expect(screen.getByRole('button', { name: 'Print' })).toBeInTheDocument();
  });

  it('shows each filter that is on as a chip, worded as the option reads; ✕ clears it', async () => {
    asPhone();
    renderWithIntl(<Bar />);
    const status = await screen.findByRole('button', { name: 'Remove filter Status: Void' });
    expect(status).toHaveTextContent('Status:Void');
    expect(screen.getByRole('button', { name: /^Remove filter From: / })).toHaveTextContent(
      '1 Dec 2026',
    );
    await userEvent.click(status);
    expect(screen.queryByRole('button', { name: /Remove filter Status/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Filters, 1 on' })).toBeInTheDocument();
  });

  it('"Clear all" runs the page\'s one clear (after the chips and in the sheet)', async () => {
    asPhone();
    const onClearAll = vi.fn();
    renderWithIntl(<Bar onClearAll={onClearAll} />);
    const chips = await screen.findAllByRole('button', { name: 'Clear all' });
    await userEvent.click(chips[0]!);
    expect(onClearAll).toHaveBeenCalledTimes(1);
  });

  it('without a page clear there is no "Clear all", only each chip', async () => {
    asPhone();
    renderWithIntl(<Bar />);
    await screen.findByRole('button', { name: 'Remove filter Status: Void' });
    expect(screen.queryByRole('button', { name: 'Clear all' })).not.toBeInTheDocument();
  });

  it('the filters open in a sheet (focus inside, Esc closes); "Show results" closes it', async () => {
    asPhone();
    renderWithIntl(<Bar />);
    const toggle = await screen.findByRole('button', { name: 'Filters, 2 on' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await userEvent.click(toggle);
    const sheet = screen.getByRole('dialog', { name: 'Filters' });
    expect(sheet).toHaveAttribute('aria-modal', 'true');
    expect(sheet).toHaveFocus();
    expect(within(sheet).getByLabelText('Status')).toBeInTheDocument();
    await userEvent.click(within(sheet).getByRole('button', { name: 'Show results' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(toggle).toHaveFocus();
    await userEvent.click(toggle);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the fields mounted when the sheet opens and closes (no second request)', async () => {
    asPhone();
    let mounts = 0;
    function Counted() {
      useEffect(() => {
        mounts += 1;
      }, []);
      return <span>field</span>;
    }
    renderWithIntl(
      <FilterBar>
        <Counted />
      </FilterBar>,
    );
    const toggle = await screen.findByRole('button', { name: 'Filters' });
    await userEvent.click(toggle);
    await userEvent.click(screen.getByRole('button', { name: 'Show results' }));
    expect(mounts).toBe(1);
  });

  it('"New" floats at the bottom corner instead of sitting in the bar', async () => {
    asPhone();
    const { container } = renderWithIntl(<Bar withAction={false} />);
    await screen.findByRole('button', { name: 'Filters, 2 on' });
    const fab = container.querySelector('[data-fab]');
    expect(fab).toHaveAttribute('href', '/b/x/sales/new');
    expect(screen.getAllByRole('link', { name: 'New order' })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'More actions' })).not.toBeInTheDocument();
  });

  it('no filters at all: no "Filters" button', async () => {
    asPhone();
    renderWithIntl(<FilterBar search={<SearchField label="Search" />} />);
    expect(screen.getByRole('searchbox', { name: 'Search' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Filters/ })).not.toBeInTheDocument();
  });
});

function Picker({ onOpen }: { onOpen: () => void }) {
  const [chosen, setChosen] = useState<string | undefined>(undefined);
  return (
    <FilterBar>
      <FilterPicker
        label="Customer"
        emptyText="All customers"
        chosen={chosen}
        open={false}
        onToggle={() => (onOpen(), setChosen('Sample Store'))}
        onClear={() => setChosen(undefined)}
        clearLabel="Clear customer"
      />
    </FilterBar>
  );
}

describe('<FilterPicker>', () => {
  it('nothing chosen: a button that opens the panel; chosen: the name, ✕ and a chip', async () => {
    asPhone();
    const onOpen = vi.fn();
    renderWithIntl(<Picker onOpen={onOpen} />);
    // On a phone the field is in the sheet.
    await userEvent.click(await screen.findByRole('button', { name: 'Filters' }));
    await userEvent.click(screen.getByRole('button', { name: /^Customer\s*All customers$/ }));
    expect(onOpen).toHaveBeenCalled();
    expect(
      await screen.findByRole('button', { name: 'Remove filter Customer: Sample Store' }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear customer' }));
    expect(screen.getByRole('button', { name: /^Customer\s*All customers$/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Remove filter/ })).not.toBeInTheDocument();
  });
});
