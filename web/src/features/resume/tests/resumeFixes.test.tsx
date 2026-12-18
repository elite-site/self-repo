import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ResumeUploadCard } from '../components/ResumeUploadCard';
import { ResumeMascot } from '../components/mascot/ResumeMascot';
import ExperienceStep from '../pages/steps/ExperienceStep';
import { PublicResumeViewerPage } from '../pages/PublicResumeViewerPage';
import { useResume } from '../hooks/useResume';
import { EMPTY_FORM_DATA, useResumeBuilder } from '../hooks/useResumeBuilder';
import { resumeApi, resumeBuilderApi } from '../api';
import { directoryApi } from '@/features/directory/api';
import { PublicShellProvider } from '@/shared/layout/PublicShellContext';

const showToastMock = vi.fn();

vi.mock('../api', () => ({
  resumeApi: {
    getResume: vi.fn(),
    uploadResume: vi.fn(),
    deleteResume: vi.fn(),
  },
  resumeBuilderApi: {
    listDrafts: vi.fn(),
    getPrefill: vi.fn(),
    saveDraft: vi.fn(),
    createJob: vi.fn(),
    getJobStatus: vi.fn(),
    adoptJob: vi.fn(),
    discardJob: vi.fn(),
    downloadJobPdf: vi.fn(),
  },
}));

vi.mock('@/features/directory/api', () => ({
  directoryApi: {
    getPublicStudent: vi.fn(),
  },
}));

vi.mock('@/shared/ui/Toast', () => ({
  useToast: () => ({ showToast: showToastMock }),
}));

vi.mock('@/shared/ui/ConfirmDialog', () => ({
  useConfirm: () => vi.fn().mockResolvedValue(true),
}));

function createWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

describe('Resume Phase 4 regression tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(resumeApi.getResume).mockResolvedValue(null);
    vi.mocked(resumeBuilderApi.listDrafts).mockResolvedValue({ ok: true, drafts: [] });
    vi.mocked(resumeBuilderApi.getPrefill).mockResolvedValue({
      ok: true,
      prefill: {
        personal: {},
        links: {},
        skills: [],
        projects: [],
        achievements: [],
        certificates: [],
        sourcesMeta: {
          linksCount: 0,
          skillsCount: 0,
          projectsCount: 0,
          achievementsCount: 0,
          certificatesCount: 0,
        },
      } as any,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('ResumeUploadCard prevents default on drop and passes dropped PDF to onFileDrop', async () => {
    const onFileDrop = vi.fn();
    const onCancelUpload = vi.fn();

    const { rerender } = render(
      <ResumeUploadCard
        uploading={false}
        fileInputRef={{ current: null }}
        onFileSelect={vi.fn()}
        onFileDrop={onFileDrop}
        onCancelUpload={onCancelUpload}
      />,
    );

    const dropLabel = screen.getByText(/Choose a PDF file or drag and drop/i).closest('label')!;
    const file = new File(['%PDF-1.4\nhello'], 'resume.pdf', { type: 'application/pdf' });

    const dropEvent = new Event('drop', { bubbles: true, cancelable: true }) as unknown as DragEvent;
    Object.defineProperty(dropEvent, 'dataTransfer', {
      value: { files: [file] },
    });

    fireEvent(dropLabel, dropEvent);

    expect(dropEvent.defaultPrevented).toBe(true);
    expect(onFileDrop).toHaveBeenCalledWith(file);

    rerender(
      <ResumeUploadCard
        uploading={true}
        uploadProgress={65}
        fileInputRef={{ current: null }}
        onFileSelect={vi.fn()}
        onFileDrop={onFileDrop}
        onCancelUpload={onCancelUpload}
      />,
    );

    const progressbar = await screen.findByRole('progressbar');
    expect(progressbar).toHaveAttribute('aria-valuenow', '65');
    fireEvent.click(screen.getByRole('button', { name: /cancel upload/i }));
    expect(onCancelUpload).toHaveBeenCalledTimes(1);
  });

  it('useResume accepts .pdf with empty MIME when %PDF- magic bytes match and rejects fake PDFs', async () => {
    vi.mocked(resumeApi.uploadResume).mockResolvedValue({ success: true });
    const { result } = renderHook(() => useResume(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.loading).toBe(false));

    const fakePdf = new File(['NOT_A_PDF'], 'fake.pdf', { type: '' });
    await act(async () => {
      await result.current.handleFileDrop(fakePdf);
    });
    expect(resumeApi.uploadResume).not.toHaveBeenCalled();
    expect(result.current.error).toMatch(/valid PDF/i);

    const validEmptyMimePdf = new File(['%PDF-1.7\ncontent'], 'cv.pdf', { type: '' });
    await act(async () => {
      await result.current.handleFileDrop(validEmptyMimePdf);
    });
    expect(resumeApi.uploadResume).toHaveBeenCalledTimes(1);
  });

  it('useResumeBuilder stops pollJob on 404 and on unmount', async () => {
    vi.useFakeTimers();
    vi.mocked(resumeBuilderApi.createJob).mockResolvedValue({
      ok: true,
      jobId: 'job-404',
      status: 'QUEUED',
      totalQueued: 1,
    });
    vi.mocked(resumeBuilderApi.getJobStatus).mockRejectedValue({ status: 404 });

    const { result, unmount } = renderHook(() => useResumeBuilder(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await Promise.resolve();
    });

    await act(async () => {
      await result.current.generatePDF();
    });

    expect(resumeBuilderApi.getJobStatus).toHaveBeenCalledTimes(1);

    // Advance timers: 404 must stop polling immediately (no second call)
    await act(async () => {
      vi.advanceTimersByTime(15_000);
      await Promise.resolve();
    });
    expect(resumeBuilderApi.getJobStatus).toHaveBeenCalledTimes(1);
    expect(result.current.error).toMatch(/Unable to check PDF build status/i);

    // Now test unmount while QUEUED polling is active
    vi.mocked(resumeBuilderApi.createJob).mockResolvedValue({
      ok: true,
      jobId: 'job-unmount',
      status: 'QUEUED',
      totalQueued: 1,
    });
    vi.mocked(resumeBuilderApi.getJobStatus).mockResolvedValue({
      ok: true,
      job: {
        id: 'job-unmount',
        status: 'QUEUED',
        template: 'ats-1',
        filePath: null,
        errorSummary: null,
        attempt: 0,
        maxAttempts: 3,
        retryAt: null,
        emailedAt: null,
        adoptedAt: null,
        discardedAt: null,
        createdAt: '',
        updatedAt: '',
        queuePosition: 1,
        downloadUrl: null,
      },
    });

    await act(async () => {
      await result.current.generatePDF();
    });
    expect(resumeBuilderApi.getJobStatus).toHaveBeenCalledTimes(2);

    unmount();

    await act(async () => {
      vi.advanceTimersByTime(15_000);
      await Promise.resolve();
    });
    expect(resumeBuilderApi.getJobStatus).toHaveBeenCalledTimes(2);
  });

  it('ResumeMascot eyes have visible bg-* classes in every mood and no animate-animate-* class', () => {
    const moods = ['idle', 'saving', 'happy', 'worried', 'celebrating'] as const;
    const expectedBg: Record<(typeof moods)[number], string> = {
      idle: 'bg-brand',
      saving: 'bg-brand',
      happy: 'bg-status-approved',
      worried: 'bg-warning',
      celebrating: 'bg-status-approved',
    };

    for (const mood of moods) {
      const { container, unmount } = render(
        <ResumeMascot mood={mood} step={1} stepLabel="Personal" message="Hello" />,
      );
      const eyes = container.querySelectorAll('.w-2\\.5.h-2\\.5.rounded-full');
      expect(eyes).toHaveLength(2);
      eyes.forEach((eye) => {
        expect(eye.className).toContain(expectedBg[mood]);
      });
      expect(container.innerHTML).not.toContain('animate-animate-');
      unmount();
    }
  });

  it('ExperienceStep allows removing the last optional experience item', () => {
    const onChange = vi.fn();
    render(
      <ExperienceStep
        value={{
          ...EMPTY_FORM_DATA,
          experience: [{ role: 'Intern', company: 'Acme', dates: '2025', bullets: ['Built API'] }],
        }}
        onChange={onChange}
      />,
    );

    const removeBtn = screen.getByRole('button', { name: /remove experience/i });
    expect(removeBtn).not.toBeDisabled();
    fireEvent.click(removeBtn);
    expect(onChange).toHaveBeenCalledWith({ experience: [] });
  });

  it('PublicResumeViewerPage prefers /api/public/media/resume/:id over driveFileId and sets sandbox + referrerPolicy', async () => {
    vi.mocked(directoryApi.getPublicStudent).mockResolvedValue({
      name: 'Alice Dev',
      rollNo: '23K61A1201',
      resumes: [
        {
          id: 'res-42',
          driveFileId: 'raw-drive-secret-id',
          previewUrl: 'https://drive.google.com/file/d/raw-drive-secret-id/preview',
          viewUrl: 'https://drive.google.com/file/d/raw-drive-secret-id/view',
        },
      ],
    } as any);

    render(
      <PublicShellProvider value={{ hasShell: true }}>
        <MemoryRouter initialEntries={['/students/23K61A1201/resume']}>
          <Routes>
            <Route path="/students/:rollNo/resume" element={<PublicResumeViewerPage />} />
          </Routes>
        </MemoryRouter>
      </PublicShellProvider>,
    );

    const iframe = await screen.findByTitle("Alice Dev's Resume");
    expect(iframe.getAttribute('src')).toContain('/api/public/media/resume/res-42');
    expect(iframe.getAttribute('src')).not.toContain('drive.google.com');
    expect(iframe.getAttribute('src')).not.toContain('raw-drive-secret-id');
    expect(iframe).toHaveAttribute('sandbox', 'allow-same-origin');
    expect(iframe).toHaveAttribute('referrerpolicy', 'no-referrer');
  });

  it('PublicResumeViewerPage falls back to viewUrl with allow-scripts allow-same-origin for cross-origin fallback and blocks javascript:', async () => {
    vi.mocked(directoryApi.getPublicStudent).mockResolvedValue({
      name: 'Bob Cross',
      rollNo: '23K61A1202',
      resumes: [
        {
          viewUrl: 'https://cdn.example.com/resumes/bob.pdf',
        },
      ],
    } as any);

    const { unmount } = render(
      <PublicShellProvider value={{ hasShell: true }}>
        <MemoryRouter initialEntries={['/students/23K61A1202/resume']}>
          <Routes>
            <Route path="/students/:rollNo/resume" element={<PublicResumeViewerPage />} />
          </Routes>
        </MemoryRouter>
      </PublicShellProvider>,
    );

    const iframe = await screen.findByTitle("Bob Cross's Resume");
    expect(iframe.getAttribute('src')).toContain('https://cdn.example.com/resumes/bob.pdf');
    expect(iframe).toHaveAttribute('sandbox', 'allow-scripts allow-same-origin');
    expect(iframe).toHaveAttribute('referrerpolicy', 'no-referrer');
    unmount();

    vi.mocked(directoryApi.getPublicStudent).mockResolvedValue({
      name: 'Evil User',
      rollNo: '23K61A1203',
      resumes: [
        {
          viewUrl: 'javascript:alert(1)',
        },
      ],
    } as any);

    render(
      <PublicShellProvider value={{ hasShell: true }}>
        <MemoryRouter initialEntries={['/students/23K61A1203/resume']}>
          <Routes>
            <Route path="/students/:rollNo/resume" element={<PublicResumeViewerPage />} />
          </Routes>
        </MemoryRouter>
      </PublicShellProvider>,
    );

    expect(await screen.findByText(/Resume Not Available/i)).toBeInTheDocument();
    expect(document.querySelector('iframe')).toBeNull();
  });
});
