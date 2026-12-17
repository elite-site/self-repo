import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PublicBottomTabBar } from '../PublicBottomTabBar';
import { BottomTabBar } from '../BottomTabBar';
import { PublicSparkCompanion } from '@/shared/mascot/PublicSparkCompanion';
import { PublicProfileNavbar } from '@/features/public-profile/components/PublicProfileNavbar';

vi.mock('@/context/ThemeContext', () => ({
  useThemeState: () => ({
    theme: 'system',
    resolvedTheme: 'light',
    setTheme: vi.fn(),
    toggleTheme: vi.fn(),
  }),
}));

describe('Public & Student mobile iPhone docks and Spark companion', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
  });

  it('PublicBottomTabBar renders 4 mobile destinations without quick search', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <PublicBottomTabBar session={null} />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Students' })).toHaveAttribute('href', '/students');
    expect(screen.getByRole('link', { name: 'Events' })).toHaveAttribute('href', '/events');
    expect(screen.getByRole('link', { name: 'Sign In' })).toHaveAttribute('href', '/login');
    expect(screen.queryByRole('button', { name: /search/i })).not.toBeInTheDocument();
  });

  it('PublicBottomTabBar switches Sign In tab to Portal when signed in', () => {
    render(
      <MemoryRouter initialEntries={['/students']}>
        <PublicBottomTabBar
          session={{
            student: {
              id: 's1',
              name: 'Aarav',
              rollNo: '22A91A1201',
              year: 3,
              section: 'A',
              branch: 'IT',
              photoUrl: null,
              onboardingStatus: 'COMPLETED',
            },
          } as never}
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Portal' })).toHaveAttribute('href', '/dashboard');
  });

  it('BottomTabBar opens draggable DoorsMenu bottom sheet with Bento tiles', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <BottomTabBar unreadCount={3} onLogout={vi.fn()} />
      </MemoryRouter>,
    );

    const moreBtn = screen.getByRole('button', { name: /More/i });
    expect(moreBtn).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(moreBtn);
    expect(moreBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Explore Portal')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close menu' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign out/i })).toBeInTheDocument();
  });

  it('PublicSparkCompanion expands route-aware tip and dismisses for the session', () => {
    render(
      <MemoryRouter initialEntries={['/students']}>
        <PublicSparkCompanion />
      </MemoryRouter>,
    );

    const sparkBtn = screen.getByRole('button', { name: 'Spark assistant: explore ELITE' });
    fireEvent.click(sparkBtn);

    expect(screen.getByText(/Filter by year, section, or tech stack/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss Spark companion' }));
    expect(
      screen.queryByRole('button', { name: 'Spark assistant: explore ELITE' }),
    ).not.toBeInTheDocument();
    expect(window.sessionStorage.getItem('elite_public_spark_dismissed')).toBe('1');
  });

  it('PublicProfileNavbar opens mobile overlay menu without layout height jump', () => {
    const setMobileMenuOpen = vi.fn();
    const { rerender } = render(
      <MemoryRouter>
        <PublicProfileNavbar
          name="Aarav Sharma"
          initials="AS"
          activeSection="home"
          hasResume={false}
          resumeDownloadHref={null}
          mobileMenuOpen={false}
          setMobileMenuOpen={setMobileMenuOpen}
          onShare={vi.fn()}
        />
      </MemoryRouter>,
    );

    const toggle = screen.getByRole('button', { name: 'Toggle navigation menu' });
    fireEvent.click(toggle);
    expect(setMobileMenuOpen).toHaveBeenCalledWith(true);

    rerender(
      <MemoryRouter>
        <PublicProfileNavbar
          name="Aarav Sharma"
          initials="AS"
          activeSection="home"
          hasResume={false}
          resumeDownloadHref={null}
          mobileMenuOpen
          setMobileMenuOpen={setMobileMenuOpen}
          onShare={vi.fn()}
        />
      </MemoryRouter>,
    );

    const menu = document.getElementById('mobile-nav-menu');
    expect(menu).toBeInTheDocument();
    expect(menu?.className).toContain('absolute');
    expect(menu?.className).toContain('top-full');
  });
});
