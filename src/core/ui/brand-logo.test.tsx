import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SidebarBrand } from './brand-logo';

describe('SidebarBrand', () => {
  it('puts the logo before the name, which is announced once', () => {
    const { container } = render(<SidebarBrand title="Example Group" />);
    const logo = container.querySelector('img')!;
    expect(logo).toHaveAttribute('alt', '');
    const name = screen.getByText('Example Group');
    expect(logo.compareDocumentPosition(name)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('keeps only the logo when collapsed, carrying the name as its alt text', () => {
    render(<SidebarBrand title="Example Group" collapsed />);
    expect(screen.getByRole('img', { name: 'Example Group' })).toBeInTheDocument();
    expect(screen.queryByText('Example Group')).not.toBeInTheDocument();
  });
});
