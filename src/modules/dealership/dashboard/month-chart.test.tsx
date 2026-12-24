import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CommissionLines } from './commission-lines';
import { SalesBars } from './sales-bars';

const LABELS = ['Jul', 'Aug', 'Sept', 'Oct'];

/** jsdom lays nothing out, so the chart is told its size: 444 × 184 gives a plot of 396 × 150. */
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly report: (entries: unknown[]) => void) {}
      observe() {
        this.report([{ contentRect: { width: 444, height: 184 } }]);
      }
      disconnect() {}
    },
  );
  return () => vi.unstubAllGlobals();
});

async function renderBars() {
  const view = render(
    <>
      <h2 id="title">Sales</h2>
      <SalesBars
        labels={LABELS}
        labelledBy="title"
        axisLabel={(value) => `n${value}`}
        tooltipValue={(value) => (value === null ? '—' : `৳${value}`)}
        series={[
          { key: 'a', label: 'Collection', values: [10, 0, 30, null], dot: '', className: 'a' },
          { key: 'b', label: 'Sales', values: [40, 20, 5, null], dot: '', className: 'b' },
        ]}
      />
    </>,
  );
  await act(async () => {});
  return { ...view, chart: screen.getByRole('application', { name: 'Sales' }) };
}

describe('the dashboard charts', () => {
  it('draws a bar for every amount above zero, with both axes', async () => {
    const { chart } = await renderBars();
    expect(chart.querySelectorAll('.a path')).toHaveLength(2);
    expect(chart.querySelectorAll('.b path')).toHaveLength(3);
    for (const text of [...LABELS, 'n0', 'n10', 'n20', 'n30', 'n40']) {
      expect(within(chart as HTMLElement).getByText(text)).toBeInTheDocument();
    }
  });

  it('shows the figures of the month under the pointer, and hides them outside the plot', async () => {
    const { chart } = await renderBars();
    const figures = screen.getByRole('status');
    expect(figures).toBeEmptyDOMElement();
    fireEvent.mouseMove(chart, { clientX: 44 + 99 * 2.5, clientY: 80 });
    expect(figures).toHaveTextContent('SeptCollection৳30Sales৳5');
    fireEvent.mouseMove(chart, { clientX: 44 + 99 * 3.5, clientY: 80 });
    expect(figures).toHaveTextContent('OctCollection—Sales—');
    fireEvent.mouseMove(chart, { clientX: 20, clientY: 80 });
    expect(figures).toBeEmptyDOMElement();
  });

  it('can be read with the arrow keys', async () => {
    const { chart } = await renderBars();
    const user = userEvent.setup();
    const figures = screen.getByRole('status');
    chart.focus();
    await user.keyboard('{ArrowRight}');
    expect(figures).toHaveTextContent('Aug');
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
    expect(figures).toHaveTextContent('Oct');
    await user.keyboard('{ArrowLeft}');
    expect(figures).toHaveTextContent('Sept');
    await user.keyboard('{Escape}');
    expect(figures).toBeEmptyDOMElement();
  });

  it('draws both years of commission, this one only as far as it has gone', async () => {
    render(
      <>
        <h2 id="title">Commission</h2>
        <CommissionLines
          points={LABELS.map((label, index) => ({
            label,
            current: index < 2 ? 10 * index : null,
            previous: 5,
          }))}
          currentLabel="This FY"
          previousLabel="Last FY"
          labelledBy="title"
          axisLabel={String}
          tooltipValue={(value) => (value === null ? '—' : `৳${value}`)}
        />
      </>,
    );
    await act(async () => {});
    const chart = screen.getByRole('application', { name: 'Commission' });
    const [current, previous] = [...chart.querySelectorAll('path')].map((p) => p.getAttribute('d'));
    expect(current?.match(/C/g)).toHaveLength(1);
    expect(previous?.match(/C/g)).toHaveLength(3);
    fireEvent.mouseMove(chart, { clientX: 430, clientY: 80 });
    expect(screen.getByRole('status')).toHaveTextContent('OctThis FY—Last FY৳5');
    expect(chart.querySelectorAll('circle')).toHaveLength(1);
  });
});
