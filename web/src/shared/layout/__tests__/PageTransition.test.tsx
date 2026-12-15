import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ErrorBoundary } from '@/shared/ui/ErrorBoundary';
import { PageTransition, getTransitionKey } from '../PageTransition';

describe('PageTransition getTransitionKey', () => {
  it('stabilizes lesson player routes so sibling lessons share the same key', () => {
    expect(getTransitionKey('/learning/lessons/lesson-1')).toBe('/learning/lessons');
    expect(getTransitionKey('/learning/lessons/lesson-2')).toBe('/learning/lessons');
    expect(getTransitionKey('/learning/lessons/py-intro-123')).toBe('/learning/lessons');
  });

  it('preserves exact path for different pages to allow normal route transitions', () => {
    expect(getTransitionKey('/dashboard')).toBe('/dashboard');
    expect(getTransitionKey('/learning/courses/python-101')).toBe('/learning/courses/python-101');
    expect(getTransitionKey('/profile')).toBe('/profile');
    expect(getTransitionKey('/learning')).toBe('/learning');
  });

  it('renders route content immediately on initial mount without blocking', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <PageTransition>
          <div>Dashboard Content</div>
        </PageTransition>
      </MemoryRouter>,
    );

    expect(screen.getByText('Dashboard Content')).toBeInTheDocument();
  });

  it('resets ErrorBoundary automatically when resetKeys change on navigation', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const Crashy = ({ shouldCrash }: { shouldCrash: boolean }) => {
      if (shouldCrash) throw new Error('boom');
      return <div>Recovered Page</div>;
    };

    const { rerender } = render(
      <ErrorBoundary resetKeys={['/broken']} fallbackTitle="Section failed">
        <Crashy shouldCrash={true} />
      </ErrorBoundary>,
    );

    expect(screen.getByText('Section failed')).toBeInTheDocument();

    rerender(
      <ErrorBoundary resetKeys={['/healthy']} fallbackTitle="Section failed">
        <Crashy shouldCrash={false} />
      </ErrorBoundary>,
    );

    expect(screen.queryByText('Section failed')).not.toBeInTheDocument();
    expect(screen.getByText('Recovered Page')).toBeInTheDocument();
    spy.mockRestore();
  });
});
