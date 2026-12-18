import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AchievementsTab } from '../AchievementsTab';
import { portfolioApi } from '../../api';

vi.mock('../../api', () => ({
  portfolioApi: {
    getAchievements: vi.fn(),
    createAchievement: vi.fn(),
    updateAchievement: vi.fn(),
    deleteAchievement: vi.fn(),
  },
}));

vi.mock('@/shared/ui/Toast', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

vi.mock('@/shared/ui/ConfirmDialog', () => ({
  useConfirm: () => vi.fn().mockResolvedValue(true),
}));

describe('AchievementsTab edit with proof file', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uploads selectedFile via FormData when editing an achievement', async () => {
    vi.mocked(portfolioApi.getAchievements).mockResolvedValue([
      {
        id: 'ach-1',
        title: 'Hackathon Winner',
        description: 'Won 1st prize',
        organization: 'IEEE',
        date: '2026-05-01',
        status: 'PENDING',
        isPublic: false,
      } as any,
    ]);
    vi.mocked(portfolioApi.createAchievement).mockResolvedValue({
      id: 'ach-2',
      title: 'Hackathon Winner',
    } as any);
    vi.mocked(portfolioApi.deleteAchievement).mockResolvedValue({ success: true });

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <AchievementsTab />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const editBtn = await screen.findByRole('button', { name: /edit hackathon winner/i });
    fireEvent.click(editBtn);

    const fileInput = document.getElementById('achievement-file') as HTMLInputElement;
    const proofFile = new File(['%PDF-1.4'], 'proof.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [proofFile] } });

    const saveBtn = screen.getByRole('button', { name: /save achievement/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(portfolioApi.createAchievement).toHaveBeenCalledTimes(1);
    });
    const sentFormData = vi.mocked(portfolioApi.createAchievement).mock.calls[0][0] as FormData;
    expect(sentFormData).toBeInstanceOf(FormData);
    expect(sentFormData.get('file')).toBe(proofFile);
    expect(portfolioApi.deleteAchievement).toHaveBeenCalledWith('ach-1');
    expect(portfolioApi.updateAchievement).not.toHaveBeenCalled();
  });
});
