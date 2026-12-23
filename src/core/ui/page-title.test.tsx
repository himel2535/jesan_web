import { screen } from '@testing-library/react';
import { useState } from 'react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderWithIntl } from '../../../test/utils';
import { PageHeader } from './page-header';
import { PageTitleProvider, usePageTitle } from './page-title';

/** Shows the registered page title the way the topbar does, so the test can read it back. */
function TitleReadout() {
  const title = usePageTitle();
  return <div data-testid="badge">{title ?? ''}</div>;
}

describe('<PageHeader> and the topbar title badge', () => {
  it('lifts the title to the badge and renders neither the title nor the description in the body', () => {
    renderWithIntl(
      <PageTitleProvider>
        <TitleReadout />
        <main>
          <PageHeader title="Customers" description="Shops that buy from Example Cement." />
        </main>
      </PageTitleProvider>,
    );

    expect(screen.getByTestId('badge')).toHaveTextContent('Customers');
    // The one-line blurb under the old heading is gone from the page body.
    expect(screen.queryByText('Shops that buy from Example Cement.')).not.toBeInTheDocument();
    // No duplicate heading sits in <main>; only the badge carries the title.
    expect(screen.getByRole('main')).not.toHaveTextContent('Customers');
  });

  it('keeps page-level actions in the body', () => {
    renderWithIntl(
      <PageTitleProvider>
        <main>
          <PageHeader title="Purchases" actions={<button type="button">New purchase</button>} />
        </main>
      </PageTitleProvider>,
    );

    expect(screen.getByRole('main').querySelector('button')?.textContent).toBe('New purchase');
  });

  it('clears the badge when a page without a title replaces one that has it', async () => {
    function Switcher() {
      const [onFirst, setOnFirst] = useState(true);
      return (
        <PageTitleProvider>
          <TitleReadout />
          <button type="button" onClick={() => setOnFirst(false)}>
            go
          </button>
          {onFirst ? <PageHeader title="Products" /> : <p>a detail page with no PageHeader</p>}
        </PageTitleProvider>
      );
    }

    renderWithIntl(<Switcher />);
    expect(screen.getByTestId('badge')).toHaveTextContent('Products');

    await userEvent.click(screen.getByRole('button', { name: 'go' }));
    expect(screen.getByTestId('badge')).toHaveTextContent('');
  });
});
