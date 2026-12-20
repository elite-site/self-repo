import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { PersonalActivityHeatmap, formatLocalDateKey } from '../PersonalActivityHeatmap';

describe('PersonalActivityHeatmap', () => {
  it('renders streak metrics, 12-month grid, and updates live hover readout', async () => {
    const user = userEvent.setup();
    const today = new Date();
    const todayKey = formatLocalDateKey(today);

    render(
      <PersonalActivityHeatmap
        heatmap={{
          totalActions: 12,
          activeDays: 4,
          currentStreak: 3,
          longestStreak: 5,
          dailyContributions: [{ date: todayKey, count: 6 }],
        }}
      />,
    );

    expect(screen.getByText('Personal Activity Heatmap')).toBeInTheDocument();
    expect(screen.getByText('Total Actions')).toBeInTheDocument();
    expect(screen.getByText('Current Streak')).toBeInTheDocument();
    expect(screen.getByText('Longest Streak')).toBeInTheDocument();
    expect(screen.getByText('Active Days')).toBeInTheDocument();

    const grid = screen.getByRole('grid', { name: /personal activity heatmap/i });
    expect(grid).toBeInTheDocument();

    const activeCell = screen.getByRole('button', { name: /6 actions/i });
    await user.hover(activeCell);
    expect(screen.getByText(/6 actions/i)).toBeInTheDocument();
  });
});
