import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReadmeExcerptView } from '../ReadmeExcerptView';
import { VideoPlayer } from '../VideoPlayer';
import { CodeChefBadges } from '@/features/codechef/components/CodeChefBadges';
import { PublicProfileAbout } from '@/features/public-profile/components/PublicProfileAbout';
import { CertificatesTab } from '@/features/portfolio/components/CertificatesTab';
import { useGithub } from '@/features/github/hooks/useGithub';
import { useOnboarding } from '@/features/onboarding/hooks/useOnboarding';
import { portfolioApi } from '@/features/portfolio/api';
import { githubApi } from '@/features/github/api';
import { onboardingApi } from '@/features/onboarding/api';

const toastMock = vi.fn();

vi.mock('@/shared/ui/Toast', () => ({
  useToast: () => ({ showToast: toastMock, toast: toastMock }),
}));

vi.mock('@/shared/ui/ConfirmDialog', () => ({
  useConfirm: () => vi.fn().mockResolvedValue(true),
}));

vi.mock('@/features/portfolio/api', () => ({
  portfolioApi: {
    getCertificates: vi.fn(),
    createCertificate: vi.fn(),
    deleteCertificate: vi.fn(),
    toggleCertificatePublic: vi.fn(),
  },
}));

vi.mock('@/features/github/api', () => ({
  githubApi: {
    getGithubStatus: vi.fn(),
    connectGithub: vi.fn(),
    syncGithub: vi.fn(),
    disconnectGithub: vi.fn(),
    updateShowcase: vi.fn(),
    updateSkillShowcase: vi.fn(),
  },
}));

vi.mock('@/features/onboarding/api', () => ({
  onboardingApi: {
    getOnboarding: vi.fn(),
    connectGithub: vi.fn(),
    dismiss: vi.fn(),
  },
}));

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('SEC-6.5 / SEC-6.11 / SEC-6.12 Frontend Security Hardening', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('ReadmeExcerptView blocks javascript: and relative links while keeping https: and mailto:', () => {
    const markdown = [
      '[XSS](javascript:alert(1))',
      '[RelBypass](/admin/steal)',
      '[Safe](https://github.com/org/repo)',
      '[Contact](mailto:team@example.com)',
    ].join(' ');

    render(<ReadmeExcerptView excerpt={markdown} />);

    expect(screen.queryByRole('link', { name: 'XSS' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'RelBypass' })).not.toBeInTheDocument();
    expect(screen.getByText('XSS').tagName).toBe('SPAN');
    expect(screen.getByText('RelBypass').tagName).toBe('SPAN');

    const safeLink = screen.getByRole('link', { name: 'Safe' });
    expect(safeLink).toHaveAttribute('href', 'https://github.com/org/repo');
    expect(safeLink).toHaveAttribute('rel', 'noopener noreferrer nofollow');

    const mailLink = screen.getByRole('link', { name: 'Contact' });
    expect(mailLink).toHaveAttribute('href', 'mailto:team@example.com');
  });

  it('VideoPlayer strips javascript: from src, poster, and downloadHref while keeping safe URLs', () => {
    const { container, rerender } = render(
      <VideoPlayer
        src="javascript:alert(1)"
        poster="javascript:alert(2)"
        downloadHref="javascript:alert(3)"
        label="Unsafe video"
      />,
    );

    const unsafeVideo = container.querySelector('video')!;
    expect(unsafeVideo.getAttribute('src')).toBeNull();
    expect(unsafeVideo.getAttribute('poster')).toBeNull();
    expect(screen.queryByRole('link', { name: /download video/i })).not.toBeInTheDocument();

    rerender(
      <VideoPlayer
        src="/api/public/media/video/vid-1"
        poster="https://cdn.example.com/thumb.webp"
        downloadHref="/api/public/media/video/vid-1?download=1"
        label="Safe video"
      />,
    );

    const safeVideo = container.querySelector('video')!;
    expect(safeVideo).toHaveAttribute('src', '/api/public/media/video/vid-1');
    expect(safeVideo).toHaveAttribute('poster', 'https://cdn.example.com/thumb.webp');
    expect(screen.getByRole('link', { name: /download video/i })).toHaveAttribute(
      'href',
      '/api/public/media/video/vid-1?download=1',
    );
  });

  it('CodeChefBadges rejects javascript: and http:// icons while allowing https://', () => {
    render(
      <CodeChefBadges
        badges={[
          { title: 'Evil Badge', icon: 'javascript:alert(1)' },
          { title: 'Cleartext Badge', icon: 'http://cdn.codechef.com/old.png' },
          { title: 'HTTPS Badge', icon: 'https://cdn.codechef.com/good.png' },
        ]}
      />,
    );

    expect(screen.queryByAltText('Evil Badge')).not.toBeInTheDocument();
    expect(screen.queryByAltText('Cleartext Badge')).not.toBeInTheDocument();
    const goodImg = screen.getByAltText('HTTPS Badge');
    expect(goodImg).toHaveAttribute('src', 'https://cdn.codechef.com/good.png');
  });

  it('PublicProfileAbout never embeds drive.google.com iframe and uses <video> media URL', () => {
    const { container } = render(
      <PublicProfileAbout
        name="Jane Doe"
        bio="CS Student"
        specialQualities="Distributed systems"
        rollNo="23K61A1201"
        introVideo={{
          driveFileId: 'raw-drive-file-id',
          previewUrl: 'https://drive.google.com/file/d/raw-drive-file-id/preview',
          streamUrl: '/api/public/videos/stream/vid-9',
          thumbnailUrl: '/api/public/media/thumbnail/video/vid-9',
        }}
      />,
    );

    expect(container.querySelector('iframe')).toBeNull();
    const videoEl = container.querySelector('video');
    expect(videoEl).not.toBeNull();
    expect(videoEl?.getAttribute('src')).toContain('/api/public/videos/stream/vid-9');
    expect(videoEl?.getAttribute('src')).not.toContain('drive.google.com');
  });

  it('CertificatesTab drops unsafe javascript: viewUrl and adds rel="noopener noreferrer" to valid links', async () => {
    vi.mocked(portfolioApi.getCertificates).mockResolvedValue([
      {
        id: 'c-bad',
        title: 'Bad Cert',
        issuer: 'Evil',
        status: 'APPROVED',
        isPublic: true,
        viewUrl: 'javascript:alert(1)',
        fileUrl: 'javascript:alert(1)',
      },
      {
        id: 'c-good',
        title: 'Good Cert',
        issuer: 'AWS',
        status: 'APPROVED',
        isPublic: true,
        viewUrl: '/api/public/media/certificate/c-good',
      },
    ] as any);

    renderWithQuery(<CertificatesTab />);

    expect(await screen.findByText('Good Cert')).toBeInTheDocument();
    const links = screen.getAllByRole('link', { name: /view file/i });
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toMatch(/\/api\/public\/media\/certificate\/c-good$/);
    expect(links[0]).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('useGithub pins OAuth redirects to https://github.com/login/oauth/', async () => {
    const assignMock = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...window.location, assign: assignMock },
    });

    vi.mocked(githubApi.getGithubStatus).mockResolvedValue({
      connected: false,
      account: null,
      repos: [],
      showcase: [],
      skills: [],
    });

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>
        <MemoryRouter>{children}</MemoryRouter>
      </QueryClientProvider>
    );

    const { result } = renderHook(() => useGithub(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    vi.mocked(githubApi.connectGithub).mockResolvedValue({
      url: 'https://evil.example.com/login/oauth/authorize?client_id=1',
    });
    await act(async () => {
      await result.current.handleConnect();
    });
    expect(assignMock).not.toHaveBeenCalled();

    vi.mocked(githubApi.connectGithub).mockResolvedValue({
      url: 'https://github.com/not-oauth/authorize',
    });
    await act(async () => {
      await result.current.handleConnect();
    });
    expect(assignMock).not.toHaveBeenCalled();

    vi.mocked(githubApi.connectGithub).mockResolvedValue({
      url: 'https://github.com/login/oauth/authorize?client_id=abc',
    });
    await act(async () => {
      await result.current.handleConnect();
    });
    expect(assignMock).toHaveBeenCalledWith('https://github.com/login/oauth/authorize?client_id=abc');
  });

  it('useOnboarding pins OAuth redirects to https://github.com/login/oauth/', async () => {
    const assignMock = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...window.location, assign: assignMock },
    });

    vi.mocked(onboardingApi.getOnboarding).mockResolvedValue({
      onboarding: {
        status: 'PENDING',
        currentStep: 0,
        focusIntent: null,
        completedAt: null,
        dismissedAt: null,
      },
      student: {
        firstName: 'Test',
        name: 'Test Student',
        rollNo: '23K61A1201',
        year: 3,
        branch: 'IT',
        photoUrl: null,
      },
      profile: {
        biography: '',
        isPublic: true,
        links: {
          githubUrl: '',
          linkedinUrl: '',
          codechefUrl: '',
          leetcodeUrl: '',
          portfolioUrl: '',
        },
        manualSkillIds: [],
        derivedGithubSkills: [],
      },
      integrations: {
        githubConnected: false,
        githubSyncStatus: 'IDLE',
        githubRepoCount: 0,
        codechefConnected: false,
        repos: [],
      },
      assets: {
        hasResume: false,
        videoStatus: null,
      },
      skillCatalog: [],
      recommendedCourses: [],
    } as any);

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>
        <MemoryRouter>{children}</MemoryRouter>
      </QueryClientProvider>
    );

    const { result } = renderHook(() => useOnboarding(), { wrapper });

    vi.mocked(onboardingApi.connectGithub).mockResolvedValue({
      url: 'https://evil.example.com/login/oauth/authorize',
    });
    await act(async () => {
      await result.current.connectGithub();
    });
    expect(assignMock).not.toHaveBeenCalled();

    vi.mocked(onboardingApi.connectGithub).mockResolvedValue({
      url: 'https://github.com/login/oauth/authorize?client_id=xyz',
    });
    await act(async () => {
      await result.current.connectGithub();
    });
    expect(assignMock).toHaveBeenCalledWith('https://github.com/login/oauth/authorize?client_id=xyz');
  });
});
