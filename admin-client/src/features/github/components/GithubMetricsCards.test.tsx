import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { GithubMetricsCards } from './GithubMetricsCards';
import { isGithubAccountSynced, type GithubOverview } from '../types';

describe('GithubMetricsCards & status helpers', () => {
  it('treats IDLE accounts with lastSyncedAt as active synced accounts and distinguishes unsynced/failed', () => {
    const overview: GithubOverview = {
      total: 4,
      accounts: [
        {
          id: '1',
          studentId: 's1',
          login: 'synced-user',
          reposCount: 5,
          showcasedCount: 2,
          syncStatus: 'IDLE',
          lastSyncedAt: '2026-12-15T10:00:00.000Z',
        },
        {
          id: '2',
          studentId: 's2',
          login: 'pending-user',
          reposCount: 0,
          showcasedCount: 0,
          syncStatus: 'IDLE',
          lastSyncedAt: null,
        },
        {
          id: '3',
          studentId: 's3',
          login: 'queued-user',
          reposCount: 0,
          showcasedCount: 0,
          syncStatus: 'QUEUED',
          lastSyncedAt: null,
        },
        {
          id: '4',
          studentId: 's4',
          login: 'failed-user',
          reposCount: 0,
          showcasedCount: 0,
          syncStatus: 'FAILED',
          lastSyncedAt: null,
        },
      ],
    };

    expect(isGithubAccountSynced(overview.accounts[0])).toBe(true);
    expect(isGithubAccountSynced(overview.accounts[1])).toBe(false);

    render(<GithubMetricsCards overview={overview} />);
    expect(screen.getByText('Connected Accounts')).toBeInTheDocument();
    expect(screen.getByText('Active Syncs')).toBeInTheDocument();
    expect(screen.getByText('Sync Errors')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getAllByText('1')).toHaveLength(2);
  });
});
