import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { expectNoA11yViolations, renderWithIntl } from '../../../test/utils';
import { CardList, MobileCard } from './mobile-card';
import { Pill } from './pill';

describe('<MobileCard>', () => {
  it('the upper part is one link with the name, the line under it and the figures', async () => {
    const { container } = renderWithIntl(
      <CardList>
        <MobileCard
          href="/b/x/customers/c1"
          title="Sample Store"
          meta="C-0001 · 01700000000"
          badge={<Pill tone="success">Active</Pill>}
          facts={[
            { label: 'Due', value: '৳1,200', emphasis: true },
            false,
            null,
            { label: 'Collected', value: '৳300' },
          ]}
          actions={<button type="button">Actions</button>}
        />
      </CardList>,
    );
    const link = screen.getByRole('link', { name: /^Sample Store/ });
    expect(link).toHaveAttribute('href', '/b/x/customers/c1');
    expect(link).toHaveTextContent('C-0001 · 01700000000');
    expect(link).toHaveTextContent('Active');
    expect(link).toHaveTextContent('Due৳1,200');
    expect(link).toHaveTextContent('Collected৳300');
    // Falsy facts leave no place behind: two figures, two cells.
    expect(link.querySelectorAll('.grid > span')).toHaveLength(2);
    // The footer's buttons are outside the link.
    expect(link).not.toContainElement(screen.getByRole('button', { name: 'Actions' }));
    await expectNoA11yViolations(container);
  });

  it('three figures share one row; two or four go two a row', () => {
    const fact = (label: string) => ({ label, value: '1' });
    const { container, unmount } = renderWithIntl(
      <CardList>
        <MobileCard title="A" facts={[fact('a'), fact('b'), fact('c')]} />
      </CardList>,
    );
    expect(container.querySelector('.grid')).toHaveClass('grid-cols-3');
    unmount();
    const second = renderWithIntl(
      <CardList>
        <MobileCard title="B" facts={[fact('a'), fact('b')]} />
      </CardList>,
    );
    expect(second.container.querySelector('.grid')).toHaveClass('grid-cols-2');
  });

  it('without href, actions or figures: just the title, no link and no footer', () => {
    const { container } = renderWithIntl(
      <CardList>
        <MobileCard title="Plain" />
      </CardList>,
    );
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(container.querySelector('.border-t')).toBeNull();
    expect(screen.getByText('Plain')).toBeInTheDocument();
  });
});
