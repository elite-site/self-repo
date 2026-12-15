import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import {
  PageTransition,
  getTransitionKey,
  useNavigationDirection,
} from '../PageTransition';

const NavButtons: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div>
      <button type="button" onClick={() => navigate('/admin/students')}>
        Go Sibling
      </button>
      <button type="button" onClick={() => navigate('/admin/students/stu-1')}>
        Go Deeper
      </button>
      <button type="button" onClick={() => navigate('/admin/dashboard')}>
        Go Shallower
      </button>
      <button type="button" onClick={() => navigate(-1)}>
        Go Back
      </button>
    </div>
  );
};

const PersistentShell: React.FC = () => {
  const direction = useNavigationDirection();
  return (
    <div>
      <span data-testid="direction">{direction}</span>
      <PageTransition>
        <NavButtons />
      </PageTransition>
    </div>
  );
};

describe('PageTransition & navigation direction', () => {
  it('computes directional transitions across tab, forward, back, and POP navigations', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/admin/dashboard']}>
        <Routes>
          <Route path="/admin/*" element={<PersistentShell />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByTestId('direction')).toHaveTextContent('forward');

    // Same depth (/admin/dashboard -> /admin/students) => tab
    await user.click(screen.getByRole('button', { name: 'Go Sibling' }));
    expect(screen.getByTestId('direction')).toHaveTextContent('tab');

    // Deeper (/admin/students -> /admin/students/stu-1) => forward
    await user.click(screen.getByRole('button', { name: 'Go Deeper' }));
    expect(screen.getByTestId('direction')).toHaveTextContent('forward');

    // Shallower (/admin/students/stu-1 -> /admin/dashboard) => back
    await user.click(screen.getByRole('button', { name: 'Go Shallower' }));
    expect(screen.getByTestId('direction')).toHaveTextContent('back');

    // History POP => back
    await user.click(screen.getByRole('button', { name: 'Go Back' }));
    expect(screen.getByTestId('direction')).toHaveTextContent('back');
  });

  it('normalizes nested learning course sub-routes in getTransitionKey', () => {
    expect(getTransitionKey('/admin/learning/courses/course-1/edit')).toBe(
      '/admin/learning/courses/course-1',
    );
    expect(getTransitionKey('/admin/learning/courses/course-1/enrollments')).toBe(
      '/admin/learning/courses/course-1',
    );
    expect(getTransitionKey('/admin/moderation')).toBe('/admin/moderation');
  });

  it('renders children cleanly when prefers-reduced-motion is enabled', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }));

    render(
      <MemoryRouter initialEntries={['/admin/dashboard']}>
        <PageTransition>
          <div>Admin Overview Content</div>
        </PageTransition>
      </MemoryRouter>,
    );

    expect(screen.getByText('Admin Overview Content')).toBeInTheDocument();
  });
});
