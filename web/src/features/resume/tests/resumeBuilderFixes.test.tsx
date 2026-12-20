import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { EMPTY_FORM_DATA, useResumeBuilder } from '../hooks/useResumeBuilder';
import ProjectsStep from '../pages/steps/ProjectsStep';
import ReviewStep from '../pages/steps/ReviewStep';
import TemplateStep from '../pages/steps/TemplateStep';
import PersonalStep from '../pages/steps/PersonalStep';
import { estimateResumePages, getMascotGuidance } from '../utils/resumeInsights';
import { resumeBuilderApi } from '../api';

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

vi.mock('@/shared/ui/Toast', () => ({
  useToast: () => ({ showToast: showToastMock }),
}));

function createWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

describe('Resume Builder Fixes & Selective Features', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(resumeBuilderApi.listDrafts).mockResolvedValue({ ok: true, drafts: [] });
    vi.mocked(resumeBuilderApi.getPrefill).mockResolvedValue({
      ok: true,
      prefill: {
        personal: {},
        summary: { careerObjective: '' },
        education: {},
        skills: { languages: [], web: [], databases: [], tools: [], ai: [], other: [] },
        projects: [],
        achievements: [],
        sourcesMeta: {
          linksCount: 0,
          skillsCount: 0,
          projectsCount: 0,
          achievementsCount: 0,
          certificatesCount: 0,
        },
      },
    });
    vi.mocked(resumeBuilderApi.saveDraft).mockResolvedValue({
      ok: true,
      step: 1,
      updatedAt: new Date().toISOString(),
    } as any);
  });

  it('flushes the previous step (NOT the new step) when clicking Next', async () => {
    const { result } = renderHook(() => useResumeBuilder(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.loading).toBe(false));

    act(() => {
      result.current.setData({
        ...result.current.data,
        personal: { ...result.current.data.personal, fullName: 'Ada Lovelace' },
      });
    });

    await act(async () => {
      result.current.next();
    });

    expect(result.current.step).toBe(2);
    expect(resumeBuilderApi.saveDraft).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ fullName: 'Ada Lovelace' }),
    );
  });

  it('surfaces 400 validation errors on manual Save instead of swallowing them', async () => {
    vi.mocked(resumeBuilderApi.saveDraft).mockRejectedValue({
      status: 400,
      details: [{ field: 'rollNumber', message: 'Roll number is required.' }],
    });

    const { result } = renderHook(() => useResumeBuilder(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      const ok = await result.current.saveCurrent({ manual: true });
      expect(ok).toBe(false);
    });

    expect(result.current.saveStatus).toBe('error');
    expect(result.current.saveError).toBe('Roll number is required.');
    expect(showToastMock).toHaveBeenCalledWith('Roll number is required.', 'error');
  });

  it('requires rollNumber, education, and valid URLs in missing checklist', async () => {
    const { result } = renderHook(() => useResumeBuilder(), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.missing).toContain('rollNumber');
    expect(result.current.missing).toContain('education');

    act(() => {
      result.current.setData({
        ...result.current.data,
        personal: { ...result.current.data.personal, github: 'not-a-url' },
      });
    });
    expect(result.current.missing).toContain('links');
  });

  it('ProjectsStep supports Alt+ArrowDown/ArrowUp keyboard reordering', () => {
    const onChange = vi.fn();
    const projects = [
      { title: 'Alpha', techStack: [], bullets: ['A'], link: '', startDate: '2025-01', endDate: '2025-02', included: true },
      { title: 'Beta', techStack: [], bullets: ['B'], link: '', startDate: '2025-01', endDate: '2025-02', included: true },
    ];
    render(<ProjectsStep value={{ ...EMPTY_FORM_DATA, projects }} onChange={onChange} />);

    const alphaTitle = screen.getByText('Alpha');
    fireEvent.keyDown(alphaTitle, { key: 'ArrowDown', altKey: true });

    expect(onChange).toHaveBeenCalledWith({
      projects: [
        expect.objectContaining({ title: 'Beta' }),
        expect.objectContaining({ title: 'Alpha' }),
      ],
    });
    expect(screen.getByText(/Alpha moved to position 2 of 2/i)).toBeInTheDocument();
  });

  it('ProjectsStep renders 8 projects without crashing, warns >3 included, and toggles/reorders', () => {
    const onChange = vi.fn();
    const eightProjects = Array.from({ length: 8 }, (_, i) => ({
      title: `Proj ${i + 1}`,
      techStack: ['React'],
      bullets: [`Built feature ${i + 1}.`],
      link: '',
      startDate: '2025-01',
      endDate: '2025-02',
      included: true,
    }));

    render(
      <ProjectsStep
        value={{ ...EMPTY_FORM_DATA, projects: eightProjects }}
        onChange={onChange}
      />,
    );

    expect(screen.getByText(/8 projects included on PDF/i)).toBeInTheDocument();
    expect(screen.getByText(/8 \/ 8 on PDF/i)).toBeInTheDocument();
    // Only the first 3 projects auto-expand; remaining 5 stay collapsed.
    expect(screen.getAllByText(/3\/75 words/i)).toHaveLength(3);

    // Hide project 1
    fireEvent.click(screen.getByRole('button', { name: /Hide project 1 from PDF/i }));
    expect(onChange).toHaveBeenCalledWith({
      projects: expect.arrayContaining([
        expect.objectContaining({ title: 'Proj 1', included: false }),
      ]),
    });

    // Move project 2 up
    fireEvent.click(screen.getByRole('button', { name: /Move project 2 up/i }));
    const lastCall = onChange.mock.calls[onChange.mock.calls.length - 1][0];
    expect(lastCall.projects[0].title).toBe('Proj 2');
    expect(lastCall.projects[1].title).toBe('Proj 1');
  });

  it('ReviewStep lets users choose Apex ATS template and Experienced section order', () => {
    const onChange = vi.fn();
    render(
      <ReviewStep
        value={{
          ...EMPTY_FORM_DATA,
          template: 'ats-1',
          sectionOrder: 'fresher',
        }}
        onChange={onChange}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Apex ATS/i }));
    expect(onChange).toHaveBeenCalledWith({ template: 'apex-1' });

    fireEvent.click(screen.getByRole('button', { name: /Experience First/i }));
    expect(onChange).toHaveBeenCalledWith({ sectionOrder: 'experienced' });
  });

  it('TemplateStep picks template first and PersonalStep shows photo option only when template supports it', () => {
    const onChange = vi.fn();
    const onContinue = vi.fn();
    render(
      <TemplateStep
        value={{ ...EMPTY_FORM_DATA, template: 'apex-1' }}
        onChange={onChange}
        onContinue={onContinue}
      />,
    );

    expect(screen.getByText(/Choose your template first/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Sidebar Right/i }));
    expect(onChange).toHaveBeenCalledWith({ template: 'lcv-sidebar' });

    fireEvent.click(screen.getByRole('button', { name: /Start with/i }));
    expect(onContinue).toHaveBeenCalledTimes(1);

    const { rerender } = render(
      <PersonalStep value={EMPTY_FORM_DATA} onChange={onChange} templateSupportsPhoto={false} />,
    );
    expect(screen.queryByText(/Include my profile photo/i)).not.toBeInTheDocument();

    rerender(
      <PersonalStep
        value={EMPTY_FORM_DATA}
        onChange={onChange}
        templateSupportsPhoto
        templateName="Sidebar Right"
      />,
    );
    expect(screen.getByText(/Include my profile photo in Sidebar Right/i)).toBeInTheDocument();
  });

  it('estimateResumePages and getMascotGuidance warn when >3 projects are included', () => {
    const data = {
      ...EMPTY_FORM_DATA,
      projects: Array.from({ length: 6 }, (_, i) => ({
        title: `P${i}`,
        techStack: ['TS'],
        bullets: ['Built X.', 'Optimized Y.', 'Deployed Z.'],
        link: '',
        startDate: '2025-01',
        endDate: '2025-04',
        included: true,
      })),
    };

    const est = estimateResumePages(data);
    expect(est.includedProjects).toBe(6);

    const guidance = getMascotGuidance({
      step: 5,
      data,
      missing: [],
      newItemsSummary: { links: 0, skills: 0, projects: 0, achievements: 0, total: 0 },
      saving: false,
      saveError: null,
      justSynced: false,
    });
    expect(guidance.mood).toBe('worried');
    expect(guidance.tip).toMatch(/2–3 high-impact projects/i);
  });
});
