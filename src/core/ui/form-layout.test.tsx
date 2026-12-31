import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { expectNoA11yViolations, renderWithIntl } from '../../../test/utils';
import { FormActions, FormCard, FormPanel, FormRow, FormSection, formGrid3 } from './form-layout';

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

  it('FormRow puts short fields side by side, an odd last one on a full row on a phone', () => {
    const { container } = renderWithIntl(
      <FormRow>
        <label>
          English name
          <input />
        </label>
        <label>
          Bangla name
          <input />
        </label>
        <label>
          Phone
          <input />
        </label>
      </FormRow>,
    );
    const row = container.firstElementChild!;
    expect(row).toHaveClass('grid', 'grid-cols-2');
    expect(row.className).toContain('max-sm:[&>:last-child:nth-child(odd)]:col-span-2');
    expect(row.children).toHaveLength(3);
    expect(formGrid3).toContain('lg:grid-cols-3');
  });

  it('Save / Cancel stick to the bottom of a phone screen, side by side, Save wider', () => {
    const { container } = renderWithIntl(
      <FormActions>
        <button type="submit">Save</button>
        <button type="button">Cancel</button>
      </FormActions>,
    );
    const bar = container.querySelector('[data-form-actions]')!;
    expect(bar.className).toContain('max-md:sticky');
    expect(bar.className).toContain('max-md:bottom-0');
    expect(bar.className).toContain('max-md:flex-nowrap');
    expect(bar.className).toContain('safe-area-inset-bottom');
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
  });
});
