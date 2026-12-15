import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { StudentSession } from '@/shared/types';
import { HomePage } from './HomePage';

vi.mock('@/shared/layout/Navbar', () => ({
  Navbar: () => <nav data-testid="navbar" />,
}));
vi.mock('@/shared/layout/Footer', () => ({
  Footer: () => <footer data-testid="footer" />,
}));

const mockGetStudentIndex = vi.fn().mockResolvedValue([]);
const mockGetPublicStudent = vi.fn().mockResolvedValue(null);

vi.mock('@/features/directory/api', () => ({
  directoryApi: {
    getStudentIndex: (...args: unknown[]) => mockGetStudentIndex(...args),
    getPublicStudents: vi.fn().mockResolvedValue({ students: [], total: 0 }),
  },
}));

vi.mock('@/features/public-profile/api', () => ({
  publicProfileApi: {
    getPublicStudent: (...args: unknown[]) => mockGetPublicStudent(...args),
  },
}));

const renderHome = async (session: StudentSession | null = null) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <HomePage session={session} onLogout={vi.fn()} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

describe('HomePage (public landing)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    mockGetStudentIndex.mockResolvedValue([]);
    mockGetPublicStudent.mockResolvedValue(null);
  });

  it('states a value proposition without student counts, SSO details, or section numbering', async () => {
    const { container } = await renderHome();
    const h1 = screen.getByRole('heading', { level: 1 });

    expect(h1).toBeInTheDocument();
    expect(h1.textContent).not.toMatch(/^ELITE STUDENT PORTAL$/);
    expect(screen.getByText(/Browse student profiles/i)).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/Google Workspace SSO/i);
    expect(container.textContent).not.toMatch(/verified portfolios live/i);
    expect(container.textContent).not.toMatch(/GitHub Verified/i);
    expect(screen.queryByText('01')).not.toBeInTheDocument();
    expect(screen.queryByText('02')).not.toBeInTheDocument();
    expect(screen.queryByText('03')).not.toBeInTheDocument();
    expect(screen.queryByText('04')).not.toBeInTheDocument();
  });

  it('renders the hero search as a labelled control, not an unlabelled box', async () => {
    await renderHome();

    const input = screen.getByLabelText(/search students/i);
    expect(input).toBeInTheDocument();
    expect(input).toHaveAttribute('placeholder', 'Name, roll number, or skill');
  });

  it('keeps one sign-in label across the page', async () => {
    await renderHome();

    const signIn = screen.getAllByRole('button', { name: /student sign in/i });
    expect(signIn).toHaveLength(1);
  });

  it('offers exactly one secondary action, and no "or" divider', async () => {
    const { container } = await renderHome();

    expect(screen.getByRole('link', { name: /browse directory/i })).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/>or</);
  });

  it('rotates one student at a time from the client-side index with their respective links', async () => {
    mockGetStudentIndex.mockResolvedValue([
      {
        id: 'stu-1',
        rollNo: '23B81A1201',
        name: 'Aarav Verma',
        year: 3,
        section: 'A',
        skills: ['TypeScript', 'React'],
      },
      {
        id: 'stu-2',
        rollNo: '23B81A1202',
        name: 'Diya Nair',
        year: 3,
        section: 'A',
        skills: ['Python', 'FastAPI'],
      },
    ]);

    mockGetPublicStudent.mockImplementation(async (rollNo: string) => ({
      id: rollNo === '23B81A1201' ? 'stu-1' : 'stu-2',
      rollNo,
      name: rollNo === '23B81A1201' ? 'Aarav Verma' : 'Diya Nair',
      profile: {
        biography: `Bio for ${rollNo}`,
        githubUrl: `https://github.com/${rollNo.toLowerCase()}`,
        linkedinUrl: `https://www.linkedin.com/in/${rollNo.toLowerCase()}`,
        portfolioUrl: `https://${rollNo.toLowerCase()}.dev`,
      },
      resumes: [{ id: 'res-1', viewUrl: `/api/public/media/resume/${rollNo}` }],
      introVideo: { streamUrl: `/api/public/videos/stream/${rollNo}` },
    }));

    await renderHome();

    const nextBtn = await screen.findByRole('button', { name: /next student/i });
    expect(nextBtn).toBeInTheDocument();

    // Respective student links appear around the hero card without "Verified"
    await waitFor(() => {
      expect(screen.getAllByRole('link', { name: /^LinkedIn$/i }).length).toBeGreaterThan(0);
      expect(screen.getAllByRole('link', { name: /^Resume$/i }).length).toBeGreaterThan(0);
    });

    const firstRoll = screen.getAllByText(/23B81A120[12]/)[0].textContent;
    fireEvent.click(nextBtn);

    await waitFor(() => {
      const updatedRoll = screen.getAllByText(/23B81A120[12]/)[0].textContent;
      expect(updatedRoll).not.toBe(firstRoll);
    });
  });

  it('highlights the department roster in spotlight', async () => {
    await renderHome();

    expect(screen.getByText(/Department Spotlight/i)).toBeInTheDocument();
    expect(screen.getByText(/Department directory/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /browse the directory/i })).toBeInTheDocument();
  });

  it('links to the public events page', async () => {
    await renderHome();
    expect(screen.getByRole('link', { name: /browse department events/i })).toHaveAttribute(
      'href',
      '/events',
    );
  });

  it('redirects a signed-in student to the dashboard', async () => {
    await renderHome({
      student: { id: '1', name: 'Aarav Sharma', rollNo: '22BT001' },
    } as never);

    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
  });
});
