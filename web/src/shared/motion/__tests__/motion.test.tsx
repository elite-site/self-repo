import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  BentoCard,
  CountUpNumber,
  KineticHeading,
  MorphAccordion,
  MorphActionButton,
  MorphBlob,
  MorphFilterBar,
  ViewModeMorph,
} from '../index';

describe('Shared motion & morph primitives', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('MorphFilterBar switches active pill and updates aria-pressed', () => {
    const onChange = vi.fn();
    render(
      <MorphFilterBar
        ariaLabel="Batch filter"
        value="all"
        onChange={onChange}
        items={[
          { value: 'all', label: 'All', count: 12 },
          { value: 'ready', label: 'Ready', count: 5 },
        ]}
      />,
    );

    const allBtn = screen.getByRole('button', { name: /All/i });
    const readyBtn = screen.getByRole('button', { name: /Ready/i });
    expect(allBtn).toHaveAttribute('aria-pressed', 'true');
    expect(readyBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(readyBtn);
    expect(onChange).toHaveBeenCalledWith('ready');
  });

  it('ViewModeMorph toggles between grid, list, and table views', () => {
    const onChange = vi.fn();
    render(
      <ViewModeMorph
        value="grid"
        onChange={onChange}
        modes={['grid', 'list', 'table']}
      />,
    );

    expect(screen.getByRole('button', { name: 'Grid view' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Table view' }));
    expect(onChange).toHaveBeenCalledWith('table');
  });

  it('MorphAccordion expands and collapses items with aria-expanded', () => {
    render(
      <MorphAccordion
        items={[
          { id: 'q1', title: 'How do teams register?', content: 'Sign in with SASI ID.' },
          { id: 'q2', title: 'Is attendance tracked?', content: 'Yes, via QR check-in.' },
        ]}
      />,
    );

    const trigger = screen.getByRole('button', { name: /How do teams register/i });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Sign in with SASI ID.')).not.toBeInTheDocument();

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Sign in with SASI ID.')).toBeInTheDocument();
  });

  it('MorphActionButton disables on loading and displays success state', async () => {
    const { rerender } = render(
      <MorphActionButton status="idle" label="Save Profile" loadingLabel="Saving" successLabel="Saved" />,
    );

    const btn = screen.getByRole('button', { name: 'Save Profile' });
    expect(btn).toBeEnabled();

    rerender(
      <MorphActionButton status="loading" label="Save Profile" loadingLabel="Saving" successLabel="Saved" />,
    );
    const busyBtn = screen.getByRole('button', { name: 'Saving' });
    expect(busyBtn).toBeDisabled();
    expect(busyBtn).toHaveAttribute('aria-busy', 'true');

    rerender(
      <MorphActionButton status="success" label="Save Profile" loadingLabel="Saving" successLabel="Saved" />,
    );
    expect(await screen.findByText('Saved')).toBeInTheDocument();
  });

  it('KineticHeading renders index label, kicker, and heading text', () => {
    render(
      <KineticHeading as="h2" indexLabel="01" kicker="Showcase">
        Department Roster
      </KineticHeading>,
    );

    expect(screen.getByText('01')).toBeInTheDocument();
    expect(screen.getByText('Showcase')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Department Roster' })).toBeInTheDocument();
  });

  it('CountUpNumber renders tabular-nums telemetry and reaches target', async () => {
    const { container } = render(<CountUpNumber value={250} duration={0.05} suffix="+" />);
    expect(container.firstElementChild?.className).toContain('tabular-nums');
    await waitFor(() => {
      expect(container.textContent).toBe('250+');
    });
  });

  it('BentoCard and MorphBlob render without crashing', () => {
    const { container } = render(
      <BentoCard interactive>
        <MorphBlob className="h-12 w-12" />
        <span>Proof Tile</span>
      </BentoCard>,
    );

    expect(screen.getByText('Proof Tile')).toBeInTheDocument();
    expect(container.querySelector('svg path')).toBeInTheDocument();
  });
});
