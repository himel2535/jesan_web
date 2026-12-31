import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithIntl } from '../../../../../test/utils';
import { Achieved } from './sr-targets-panel';

describe('<Achieved>', () => {
  it('in a KPI card the target is smaller and the line may wrap inside the card', () => {
    const { container } = renderWithIntl(<Achieved card amount="5600000.00" target="2000000.00" />);
    const target = screen.getByText(/of/);
    expect(target).toHaveClass('text-sm');
    expect(container.firstElementChild).not.toHaveClass('whitespace-nowrap');
  });

  it('in a table row it stays on one line', () => {
    const { container } = renderWithIntl(<Achieved amount="5600000.00" target="2000000.00" />);
    expect(container.firstElementChild).toHaveClass('whitespace-nowrap');
  });

  it('shows only the amount without a target', () => {
    renderWithIntl(<Achieved card amount="5600000.00" target={null} />);
    expect(screen.queryByText(/of/)).toBeNull();
  });
});
