import { screen, within } from '@testing-library/react';
import { ShoppingCart } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { expectNoA11yViolations, renderWithIntl } from '../../../../../test/utils';
import { ChangeLine, KpiCard, KpiGrid, ReportTable } from './report-ui';

describe('<ChangeLine>', () => {
  it('says how much a figure rose against the window before, in the good colour', () => {
    const { container } = renderWithIntl(<ChangeLine change="12.5" />);
    expect(screen.getByText(/12\.5% vs last period/)).toBeInTheDocument();
    expect(screen.getByText('Up')).toHaveClass('sr-only');
    expect(container.firstElementChild?.className).toContain('--dash-success');
  });

  it('a fall in spending is good news (rising="bad"), drawn without the minus sign', () => {
    const { container } = renderWithIntl(<ChangeLine change="-3.0" rising="bad" />);
    expect(screen.getByText(/^3% vs last period$/)).toBeInTheDocument();
    expect(screen.getByText('Down')).toBeInTheDocument();
    expect(container.firstElementChild?.className).toContain('--dash-success');
  });

  it('a fall in sales is bad news', () => {
    const { container } = renderWithIntl(<ChangeLine change="-20.0" />);
    expect(container.firstElementChild?.className).toContain('--dash-danger');
  });

  it('no change says so; null (nothing to compare with) and absent draw nothing', () => {
    renderWithIntl(<ChangeLine change="0.0" />);
    expect(screen.getByText('Same as last period')).toBeInTheDocument();
    const { container: empty } = renderWithIntl(<ChangeLine change={null} />);
    expect(empty).toBeEmptyDOMElement();
    const { container: absent } = renderWithIntl(<ChangeLine change={undefined} />);
    expect(absent).toBeEmptyDOMElement();
  });

  it('shows the Bengali text and digits', () => {
    renderWithIntl(<ChangeLine change="12.5" />, { locale: 'bn' });
    expect(screen.getByText(/আগের সময়ের তুলনায় ১২\.৫%/)).toBeInTheDocument();
  });
});

describe('<KpiCard>', () => {
  it('names itself by its label and draws the trend only with two points or more', async () => {
    const { container } = renderWithIntl(
      <KpiGrid>
        <KpiCard
          hue="blue"
          icon={ShoppingCart}
          label="Sales"
          value="৳72,000"
          note="1 record"
          change="12.5"
          trend={['100.00', '300.00', '200.00']}
        />
        <KpiCard hue="green" icon={ShoppingCart} label="Purchases" value="৳0" trend={['5.00']} />
      </KpiGrid>,
    );
    const sales = screen.getByRole('article', { name: 'Sales' });
    expect(within(sales).getByText('৳72,000')).toBeInTheDocument();
    expect(within(sales).getByText(/12\.5% vs last period/)).toBeInTheDocument();
    expect(sales.querySelector('[data-sparkline]')).not.toBeNull();
    const purchases = screen.getByRole('article', { name: 'Purchases' });
    expect(purchases.querySelector('[data-sparkline]')).toBeNull();
    await expectNoA11yViolations(container);
  });

  it('a loss is drawn in red', () => {
    renderWithIntl(<KpiCard hue="pink" icon={ShoppingCart} label="Net" value="-৳300" negative />);
    expect(screen.getByText('-৳300').className).toContain('--dash-danger');
  });
});

describe('<ReportTable>', () => {
  it('names each row and joins the empty footer cells after "Total" into one', async () => {
    const rows = [
      { id: 'a', code: 'DEL-1', name: 'One', amount: '৳10' },
      { id: 'b', code: 'DEL-2', name: 'Two', amount: '৳20' },
    ];
    const { container } = renderWithIntl(
      <ReportTable
        columns={[
          { key: 'code', header: 'No.', cell: (row) => row.code, rowHeader: true, mono: true },
          { key: 'name', header: 'Name', cell: (row) => row.name },
          { key: 'amount', header: 'Amount', align: 'right', cell: (row) => row.amount },
        ]}
        rows={rows}
        rowKey={(row) => row.id}
        footer={['Total', null, '৳30']}
      />,
    );
    expect(screen.getByRole('rowheader', { name: 'DEL-1' })).toBeInTheDocument();
    const total = screen.getByRole('row', { name: /Total/ });
    const head = within(total).getByRole('rowheader', { name: 'Total' });
    expect(head).toHaveAttribute('colspan', '2');
    expect(total).toHaveTextContent('৳30');
    expect(total.className).toContain('--rpt-total-bg');
    await expectNoA11yViolations(container);
  });
});
