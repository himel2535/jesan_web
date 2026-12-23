import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { expectNoA11yViolations, renderWithIntl } from '../../../../test/utils';
import { LoginPreferences } from './login-preferences';

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

describe('<LoginPreferences>', () => {
  beforeEach(() => {
    router.refresh.mockReset();
    delete document.documentElement.dataset.theme;
  });

  it('changes the language from the menu and closes it', async () => {
    renderWithIntl(<LoginPreferences initialTheme="glass" />);
    const toggle = screen.getByRole('button', { name: 'Language: English' });
    await userEvent.click(toggle);
    await userEvent.click(screen.getByRole('button', { name: 'বাংলা' }));

    expect(document.cookie).toContain('NEXT_LOCALE=bn');
    expect(router.refresh).toHaveBeenCalledOnce();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('offers all four themes and applies the chosen one', async () => {
    renderWithIntl(<LoginPreferences initialTheme="glass" />);
    await userEvent.click(screen.getByRole('button', { name: 'Theme: Glass' }));
    for (const name of ['Light', 'Dark', 'Midnight Royal Blue'])
      expect(screen.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'Glass' })).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(screen.getByRole('button', { name: 'Midnight Royal Blue' }));
    expect(document.documentElement.dataset.theme).toBe('night');
    expect(document.cookie).toContain('theme=night');
    expect(screen.getByRole('button', { name: 'Theme: Midnight Royal Blue' })).toBeInTheDocument();
  });

  it('has no basic accessibility violations with a menu open', async () => {
    const { container } = renderWithIntl(<LoginPreferences initialTheme="night" />);
    await userEvent.click(screen.getByRole('button', { name: /^Theme/ }));
    await expectNoA11yViolations(container);
  });
});
