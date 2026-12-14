import { PassThrough } from 'stream';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ActivityStatus, type ActivityLog } from '@prisma/client';

vi.mock('../src/modules/admin/admin.repository', () => ({
  countActivityLogs: vi.fn(),
  findActivityLogs: vi.fn(),
  findActivityLogsPage: vi.fn(),
  groupActivityLogsByOutcome: vi.fn(),
  createActivityLog: vi.fn(),
}));

import * as adminRepo from '../src/modules/admin/admin.repository';
import { streamActivityLogWorkbook } from '../src/modules/admin/services/activity-log.service';

const repo = vi.mocked(adminRepo);

function makeLog(index: number): ActivityLog {
  return {
    id: `log_${String(index).padStart(4, '0')}`,
    eventId: 'photo-2026',
    category: 'ADMIN',
    action: `ACTION_${index}`,
    details: null,
    userEmail: null,
    applicantName: null,
    status: ActivityStatus.SUCCESS,
    errorMessage: null,
    createdAt: new Date('2026-10-01T10:00:00Z'),
  };
}

function collect(sink: PassThrough): Buffer[] {
  const chunks: Buffer[] = [];
  sink.on('data', (chunk: Buffer) => chunks.push(chunk));
  return chunks;
}

describe('streamActivityLogWorkbook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('pages through the table and writes each batch to the stream', async () => {
    repo.findActivityLogsPage
      .mockResolvedValueOnce(Array.from({ length: 500 }, (_, i) => makeLog(i)))
      .mockResolvedValueOnce([makeLog(500)]);

    const sink = new PassThrough();
    const chunks = collect(sink);

    const written = await streamActivityLogWorkbook(sink);
    sink.end();

    expect(written).toBe(501);
    expect(repo.findActivityLogsPage).toHaveBeenCalledTimes(2);
    // The second page starts after the last id of the first one.
    expect(repo.findActivityLogsPage).toHaveBeenLastCalledWith('log_0499', 500);
    expect(Buffer.concat(chunks).length).toBeGreaterThan(0);
  });

  it('stops after the first short page', async () => {
    repo.findActivityLogsPage.mockResolvedValueOnce([makeLog(0), makeLog(1)]);

    const sink = new PassThrough();
    const chunks = collect(sink);

    const written = await streamActivityLogWorkbook(sink);
    sink.end();

    expect(written).toBe(2);
    expect(repo.findActivityLogsPage).toHaveBeenCalledTimes(1);
    expect(Buffer.concat(chunks).length).toBeGreaterThan(0);
  });

  it('still produces a workbook when the table is empty', async () => {
    repo.findActivityLogsPage.mockResolvedValueOnce([]);

    const sink = new PassThrough();
    const chunks = collect(sink);

    const written = await streamActivityLogWorkbook(sink);
    sink.end();

    expect(written).toBe(0);
    expect(Buffer.concat(chunks).length).toBeGreaterThan(0);
  });
});
