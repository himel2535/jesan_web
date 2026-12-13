import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { expectNoA11yViolations, renderWithIntl } from '../../../test/utils';
import { FormActions, FormCard, FormPanel, FormSection } from './form-layout';

function Sample() {
  return (
    <FormCard aria-label="Order">
      <FormPanel>
        <FormSection title="Customer" description="Pick one" headingId="h-customer">
          <label>
            Name
            <input />
          </label>
        </FormSection>
        <FormSection>
          <label>
            Note
            <input />
          </label>
        </FormSection>
      </FormPanel>
      <FormActions>
        <button type="submit">Save</button>
      </FormActions>
    </FormCard>
  );
}

describe('form layout', () => {
  it('labels a titled section by its heading and keeps untitled ones unlabelled', () => {
    renderWithIntl(<Sample />);
    const region = screen.getByRole('region', { name: 'Customer' });
    expect(region).toHaveAttribute('aria-labelledby', 'h-customer');
    expect(screen.getByText('Pick one')).toBeInTheDocument();
    expect(screen.getAllByRole('heading')).toHaveLength(1);
  });

  it('is a full-width form: no max-width cap on the form or the panel', () => {
    const { container } = renderWithIntl(<Sample />);
    const form = container.querySelector('form')!;
    expect(form.className).not.toMatch(/max-w-/);
    expect(form.firstElementChild!.className).not.toMatch(/max-w-/);
  });

  it('has no accessibility violations', async () => {
    const { container } = renderWithIntl(<Sample />);
    await expectNoA11yViolations(container);
  });
});
