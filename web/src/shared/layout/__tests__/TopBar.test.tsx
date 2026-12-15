import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { ConfirmProvider } from '@/shared/ui/ConfirmDialog';
import { TopBar } from '../TopBar';
import { CategorySubNav } from '../CategorySubNav';

vi.mock('@/context/ThemeContext', () => ({
  useThemeState: () => ({
    theme: 'system',
    resolvedTheme: 'light',
    setTheme: vi.fn(),
    toggleTheme: vi.fn(),
  }),
}));

describe('TopBar safe-area and alignment', () => {
  it('places safe-area-pt on sticky header outside the h-14 row and matches main horizontal padding', () => {
    const { container } = render(
      <MemoryRouter>
        <TopBar session={null} onLogout={vi.fn()} />
      </MemoryRouter>,
    );

    const header = container.querySelector('header');
    expect(header).toBeInTheDocument();
    expect(header?.className).toContain('safe-area-pt');
    expect(header?.className).toContain('sticky');

    const innerRow = header?.firstElementChild;
    expect(innerRow?.className).toContain('h-14');
    expect(innerRow?.className).toContain('md:px-8');
    expect(innerRow?.className).not.toContain('pt-[env(safe-area-inset-top)]');
  });

  it('anchors on the brand lockup and carries no search control', () => {
    render(
      <MemoryRouter>
        <TopBar session={null} onLogout={vi.fn()} />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: /Student Portal/i })).toHaveAttribute('href', '/dashboard');
    expect(screen.queryByRole('button', { name: 'Search the portal' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Search' })).not.toBeInTheDocument();
  });

  it('renders consolidated 6 top-bar category links and CategorySubNav for grouped pages', () => {
    render(
      <MemoryRouter initialEntries={['/learning']}>
        <TopBar session={null} onLogout={vi.fn()} />
        <CategorySubNav unreadCount={2} />
      </MemoryRouter>,
    );

    const primaryNav = screen.getByRole('navigation', { name: 'Primary' });
    expect(primaryNav).toHaveTextContent('Dashboard');
    expect(primaryNav).toHaveTextContent('Learn');
    expect(primaryNav).toHaveTextContent('Portfolio');
    expect(primaryNav).not.toHaveTextContent('CodeChef');
    expect(primaryNav).toHaveTextContent('Resume');
    expect(primaryNav).toHaveTextContent('Events');
    expect(primaryNav).toHaveTextContent('Profile');

    const learnSubNav = screen.getByRole('navigation', { name: 'Learn sections' });
    expect(learnSubNav).toHaveTextContent('LearningHub');
    expect(learnSubNav).toHaveTextContent('Resources');
    expect(learnSubNav).toHaveTextContent('My Learning');
  });

  it('places Projects, Achievements, Certificates, CodeChef, GitHub, and Intro Video inside Portfolio sub-navigation', () => {
    render(
      <MemoryRouter initialEntries={['/codechef']}>
        <TopBar session={null} onLogout={vi.fn()} />
        <CategorySubNav />
      </MemoryRouter>,
    );

    const portfolioSubNav = screen.getByRole('navigation', { name: 'Portfolio sections' });
    expect(portfolioSubNav).toHaveTextContent('Projects');
    expect(portfolioSubNav).toHaveTextContent('Achievements');
    expect(portfolioSubNav).toHaveTextContent('Certificates');
    expect(portfolioSubNav).toHaveTextContent('GitHub');
    expect(portfolioSubNav).toHaveTextContent('CodeChef');
    expect(portfolioSubNav).toHaveTextContent('Intro Video');
  });

  it('asks for confirmation before calling onLogout when Sign Out is clicked', async () => {
    const user = userEvent.setup();
    const onLogout = vi.fn();

    render(
      <MemoryRouter>
        <ConfirmProvider>
          <TopBar session={null} onLogout={onLogout} />
        </ConfirmProvider>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: /Account menu/i }));
    await user.click(screen.getByRole('menuitem', { name: /Sign Out/i }));

    expect(await screen.findByText('Sign out?')).toBeInTheDocument();
    expect(onLogout).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(onLogout).toHaveBeenCalledTimes(1));
  });
});
