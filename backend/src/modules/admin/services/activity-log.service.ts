import { ActivityStatus } from '@prisma/client';
import type { Writable } from 'stream';
import type { Prisma } from '@prisma/client';
import ExcelJS from 'exceljs';
import * as adminRepo from '../admin.repository';
import { ValidationError } from '../../../utils/appError';

const isActivityStatus = (value: string): value is ActivityStatus =>
  (Object.values(ActivityStatus) as string[]).includes(value);

const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;

/** `?page=abc` used to reach Prisma as `skip: NaN` and fail the request. */
function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(raw ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export async function getActivityLogs(query: {
  eventId?: string;
  category?: string;
  status?: string;
  search?: string;
  page?: string;
  limit?: string;
}) {
  const eventId = query.eventId || 'all';
  const category = query.category || 'ALL';
  const status = query.status || 'ALL';
  const search = (query.search || '').trim();

  const page = parsePositiveInt(query.page, 1);
  const limit = Math.min(MAX_PAGE_SIZE, parsePositiveInt(query.limit, DEFAULT_PAGE_SIZE));
  const skip = (page - 1) * limit;

  const whereClause: Prisma.ActivityLogWhereInput = {};
  if (eventId !== 'all') whereClause.eventId = eventId;
  if (category !== 'ALL') whereClause.category = category;
  if (status !== 'ALL') {
    // `status` is an enum column: an unknown value must be rejected here, not
    // handed to Prisma as a filter that can only fail at the database.
    if (!isActivityStatus(status)) {
      throw new ValidationError('Unknown activity log status.', [
        {
          field: 'status',
          message: `Must be one of ${Object.values(ActivityStatus).join(', ')}.`,
        },
      ]);
    }
    whereClause.status = status;
  }

  if (search) {
    whereClause.OR = [
      { action: { contains: search, mode: 'insensitive' } },
      { details: { contains: search, mode: 'insensitive' } },
      { applicantName: { contains: search, mode: 'insensitive' } },
      { userEmail: { contains: search, mode: 'insensitive' } },
      { errorMessage: { contains: search, mode: 'insensitive' } },
    ];
  }

  const [total, logs] = await Promise.all([
    adminRepo.countActivityLogs(whereClause),
    adminRepo.findActivityLogs(whereClause, skip, limit),
  ]);

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const statsWhere = eventId !== 'all' ? { eventId } : {};

  const [outcomeRows, applicationsToday] = await Promise.all([
    adminRepo.groupActivityLogsByOutcome(statsWhere),
    adminRepo.countActivityLogs({
      ...statsWhere,
      category: 'APPLICATION',
      createdAt: { gte: startOfToday },
    }),
  ]);

  // Total, admin-only and error-only counts all fall out of the one grouped
  // scan; only "applications today" needs a filter of its own.
  let totalActivities = 0;
  let adminActions = 0;
  let errorsCount = 0;
  for (const row of outcomeRows) {
    totalActivities += row._count._all;
    if (row.category === 'ADMIN') adminActions += row._count._all;
    if (row.status === 'ERROR') errorsCount += row._count._all;
  }

  const successRate = totalActivities > 0
    ? Number((((totalActivities - errorsCount) / totalActivities) * 100).toFixed(1))
    : 100;

  return {
    logs,
    stats: {
      totalActivities,
      applicationsToday,
      adminActions,
      errorsCount,
      successRate,
    },
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

const EXPORT_BATCH_SIZE = 500;

const EXPORT_COLUMNS = [
  { header: 'ID', key: 'id', width: 28 },
  { header: 'Timestamp', key: 'createdAt', width: 22 },
  { header: 'Category', key: 'category', width: 18 },
  { header: 'Action', key: 'action', width: 35 },
  { header: 'Applicant', key: 'applicantName', width: 25 },
  { header: 'User Email', key: 'userEmail', width: 28 },
  { header: 'Status', key: 'status', width: 12 },
  { header: 'Details', key: 'details', width: 45 },
];

/**
 * Writes the audit trail to `destination` as a true streaming workbook: one
 * keyset page of rows in memory at a time, each row committed to the stream
 * before the next page is read. The old version loaded up to 2000 rows plus the
 * whole workbook first, which is the part that grew with the table.
 *
 * Returns how many rows were written so the caller can log the export size.
 */
export async function streamActivityLogWorkbook(destination: Writable): Promise<number> {
  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
    stream: destination,
    useStyles: true,
    useSharedStrings: false,
  });
  workbook.creator = 'ELITE Student Portal Admin';

  const worksheet = workbook.addWorksheet('Activity Audit Logs');
  worksheet.columns = EXPORT_COLUMNS.map((column) => ({ ...column }));

  const headerRow = worksheet.addRow(EXPORT_COLUMNS.map((column) => column.header));
  headerRow.font = { bold: true };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
  headerRow.commit();

  let cursor: string | null = null;
  let written = 0;

  for (;;) {
    const batch = await adminRepo.findActivityLogsPage(cursor, EXPORT_BATCH_SIZE);
    if (batch.length === 0) break;

    for (const log of batch) {
      worksheet
        .addRow({
          id: log.id,
          createdAt: log.createdAt.toISOString(),
          category: log.category,
          action: log.action,
          applicantName: log.applicantName || '',
          userEmail: log.userEmail || '',
          status: log.status,
          details: log.details || '',
        })
        .commit();
      written += 1;
    }

    cursor = batch[batch.length - 1].id;
    if (batch.length < EXPORT_BATCH_SIZE) break;
  }

  worksheet.commit();
  await workbook.commit();

  return written;
}
