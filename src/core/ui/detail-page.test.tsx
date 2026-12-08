import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoA11yViolations, renderWithIntl } from '../../../test/utils';
import {
  Breadcrumbs,
  DetailHero,
  DetailMeta,
  DetailPage,
  DetailSection,
  DetailStat,
  DetailStats,
  MoreMenu,
  StatusPill,
} from './detail-page';

describe('detail page building blocks', () => {
  it('breadcrumb: a home link, list links, and the current page without a link', () => {
    renderWithIntl(
      <Breadcrumbs
        homeHref="/b/x"
        items={[{ label: 'Customers', href: '/b/x/customers' }, { label: 'Sample Store' }]}
      />,
    );
    const nav = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/b/x');
    expect(screen.getByRole('link', { name: 'Customers' })).toHaveAttribute(
      'href',
      '/b/x/customers',
    );
    expect(screen.queryByRole('link', { name: 'Sample Store' })).not.toBeInTheDocument();
    expect(screen.getByText('Sample Store')).toHaveAttribute('aria-current', 'page');
  });

  it('"More" is not there without items; an item closes the menu and then calls back', async () => {
    const { unmount } = renderWithIntl(<MoreMenu items={[]} />);
    expect(screen.queryByRole('button', { name: 'More' })).not.toBeInTheDocument();
    unmount();

    const onSelect = vi.fn();
    renderWithIntl(
      <MoreMenu
        items={[
          { key: 'a', label: 'Deactivate', tone: 'danger', onSelect },
          { key: 'b', label: 'Open list', href: '/b/x/list' },
        ]}
      />,
    );
    const more = screen.getByRole('button', { name: 'More' });
    expect(screen.queryByRole('button', { name: 'Deactivate' })).not.toBeInTheDocument();
    await userEvent.click(more);
    expect(more).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: 'Open list' })).toHaveAttribute('href', '/b/x/list');
    await userEvent.click(screen.getByRole('button', { name: 'Deactivate' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(more).toHaveAttribute('aria-expanded', 'false');
  });

  it('a figure links only when given an href, named by its link label', () => {
    renderWithIntl(
      <DetailStats>
        <DetailStat icon={null} label="Current due" value="৳0.00" href="/l" linkLabel="Ledger" />
        <DetailStat icon={null} label="Collected" value="৳5.00" />
      </DetailStats>,
    );
    expect(screen.getByRole('link', { name: 'Ledger' })).toHaveAttribute('href', '/l');
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByText('Collected').nextElementSibling).toHaveTextContent('৳5.00');
  });

  it('no figures → no row at all', () => {
    const { container } = renderWithIntl(<DetailStats>{null}</DetailStats>);
    expect(container).toBeEmptyDOMElement();
  });

  it('section rows are label/value pairs: the value follows its label', () => {
    renderWithIntl(
      <DetailSection
        title="Customer information"
        rows={[
          { label: 'Phone', value: '01712345678', icon: <svg /> },
          { label: 'Area', value: null },
        ]}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Customer information' })).toBeInTheDocument();
    expect(screen.getAllByRole('term')).toHaveLength(2);
    expect(screen.getByText('Phone').nextElementSibling).toHaveTextContent('01712345678');
    expect(screen.getByText('Area').nextElementSibling).toHaveTextContent('—');
  });

  it('footer strip skips empty items; a whole page has no a11y violations', async () => {
    const { container } = renderWithIntl(
      <DetailPage>
        <Breadcrumbs homeHref="/b/x" items={[{ label: 'Sample' }]} />
        <DetailHero
          icon={<svg />}
          title="Sample Store"
          subtitle="C-0001"
          status={<StatusPill tone="success">Active</StatusPill>}
          moreItems={[{ key: 'a', label: 'Deactivate', onSelect: () => undefined }]}
        />
        <DetailStats>
          <DetailStat icon={<svg />} label="Due" value="৳0.00" emphasis />
        </DetailStats>
        <DetailSection title="Info" rows={[{ label: 'Phone', value: '017' }]} />
        <DetailMeta items={['Created: 8 Dec 2026', null, false]} />
      </DetailPage>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Sample Store' })).toBeInTheDocument();
    expect(screen.getByText('Created: 8 Dec 2026')).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });
});
