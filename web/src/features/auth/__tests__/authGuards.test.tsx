import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { authApi } from '../api';
import { LoginPage } from '../pages/LoginPage';
import type { StudentSession } from '@/shared/types';

const activeSession: StudentSession = {
  student: {
    id: 'student-1',
    rollNo: '24IT0001',
    name: 'Test Student',
    email: '24it0001@sasi.ac.in',
    year: 2,
    section: 'A',
    branch: 'IT',
    skills: [],
    status: 'ACTIVE',
    onboardingStatus: 'COMPLETED',
  },
};

describe('auth open-redirect guards', () => {
  it('rejects protocol-relative // and backslash /\\ returnTo paths in getOAuthAuthorizeUrl', () => {
    const base = authApi.getOAuthAuthorizeUrl();

    expect(authApi.getOAuthAuthorizeUrl('//evil.example')).toBe(base);
    expect(authApi.getOAuthAuthorizeUrl('/\\evil.example')).toBe(base);
    expect(authApi.getOAuthAuthorizeUrl('\\evil.example')).toBe(base);

    const safe = authApi.getOAuthAuthorizeUrl('/events/tech-fest');
    expect(safe).toContain('return_to=');
    expect(safe).toContain(encodeURIComponent('/events/tech-fest'));
  });

  it('rejects /\\ returnTo in LoginPage and falls back to /dashboard', () => {
    render(
      <MemoryRouter initialEntries={['/login?returnTo=/\\evil.example']}>
        <Routes>
          <Route
            path="/login"
            element={
              <LoginPage
                session={activeSession}
                authChecking={false}
                sessionError={null}
                onRetry={() => {}}
              />
            }
          />
          <Route path="/dashboard" element={<div>Dashboard Page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Dashboard Page')).toBeInTheDocument();
  });

  it('allows safe relative returnTo in LoginPage', () => {
    render(
      <MemoryRouter initialEntries={['/login?returnTo=/events/tech-fest']}>
        <Routes>
          <Route
            path="/login"
            element={
              <LoginPage
                session={activeSession}
                authChecking={false}
                sessionError={null}
                onRetry={() => {}}
              />
            }
          />
          <Route path="/events/tech-fest" element={<div>Event Target</div>} />
          <Route path="/dashboard" element={<div>Dashboard Page</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('Event Target')).toBeInTheDocument();
  });
});
