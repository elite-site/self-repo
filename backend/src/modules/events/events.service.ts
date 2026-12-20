import * as repo from './events.repository';
import { isInternalEvent, INTERNAL_EVENT_ID } from '../../config/constants';
import { AppError } from '../../utils/appError';
import { ActivityService } from '../admin';
import { notifyAllStudentsAboutEvent } from '../students';
import { dispatchEmailTrigger } from '../email';
import ExcelJS from 'exceljs';

let cachedOpenEvents: { data: any[]; expiry: number } | null = null;

export function invalidateStudentEventsCache(): void {
  cachedOpenEvents = null;
}

function formatEligibilityLabel(eligibilityYears?: number[] | null, year?: number | null): string {
  if (Array.isArray(eligibilityYears) && eligibilityYears.length > 0) {
    return eligibilityYears.map((y) => `Year ${y}`).join(', ');
  }
  return year ? `Year ${year}` : 'All students';
}

function mapStudentEvent(e: any) {
  const teamEnabled = Boolean(e.teamEnabled);
  const teamMin = e.teamMin ?? 1;
  const teamMax = e.teamMax ?? 4;
  return {
    ...e,
    title: e.name,
    date: e.eventDate || e.createdAt,
    eligibility: formatEligibilityLabel(e.eligibilityYears, e.year),
    deadline: e.registrationEnd || null,
    teamEnabled,
    teamMin,
    teamMax,
    minTeamSize: teamEnabled ? teamMin : 1,
    maxTeamSize: teamEnabled ? teamMax : 1,
  };
}

export async function getOpenStudentEvents() {
  if (cachedOpenEvents && Date.now() < cachedOpenEvents.expiry) {
    return cachedOpenEvents.data;
  }

  const events = await repo.findOpenEvents(100);
  const mapped = events.map(mapStudentEvent);

  cachedOpenEvents = { data: mapped, expiry: Date.now() + 15_000 };
  return mapped;
}

export async function getStudentEventById(idOrSlug: string) {
  if (isInternalEvent(idOrSlug)) {
    throw new AppError('NOT_FOUND', 'Event not found', 404);
  }

  const event = await repo.findEventByIdOrSlug(idOrSlug);
  if (!event) {
    throw new AppError('NOT_FOUND', 'Event not found', 404);
  }

  return {
    ...mapStudentEvent(event),
    registrationFields: event.formFields,
  };
}

export async function registerStudentForEvent(
  idOrSlug: string,
  studentId: string,
  body: any
) {
  if (isInternalEvent(idOrSlug)) {
    throw new AppError('NOT_FOUND', 'Event not found', 404);
  }

  const event = await repo.findEventByIdOrSlug(idOrSlug);
  if (!event || event.id === INTERNAL_EVENT_ID) {
    throw new AppError('NOT_FOUND', 'Event not found', 404);
  }
  if (event.status !== 'OPEN') {
    throw new AppError('EVENT_CLOSED', 'Registrations are not open for this event.', 400);
  }

  const now = new Date();
  if (event.registrationStart && now < new Date(event.registrationStart)) {
    throw new AppError('REGISTRATION_NOT_OPEN', 'Registration window has not started yet.', 400);
  }
  if (event.registrationEnd && now > new Date(event.registrationEnd)) {
    throw new AppError('REGISTRATION_CLOSED', 'Registration deadline has passed.', 400);
  }

  const student = await repo.findStudentForRegistration(studentId);
  if (!student || student.status !== 'ACTIVE') {
    throw new AppError('NOT_ACTIVE', 'Your account is not eligible for event registration.', 403);
  }

  if (
    Array.isArray(event.eligibilityYears) &&
    event.eligibilityYears.length > 0 &&
    !event.eligibilityYears.includes(student.year)
  ) {
    throw new AppError('NOT_ELIGIBLE', 'Your academic year is not eligible for this event.', 403);
  }

  if (event.minCompletion > 0) {
    const checks = [
      Boolean(student.profile?.biography),
      Boolean(student.profile?.photoDriveId),
      Boolean(student.profile?.githubUrl || student.profile?.linkedinUrl),
      (student.profile?.skills?.length ?? 0) > 0,
      student.introVideos.length > 0 || student.resumes.length > 0,
    ];
    const pct = Math.round((checks.filter(Boolean).length / checks.length) * 100);
    if (pct < event.minCompletion) {
      throw new AppError(
        'PROFILE_INCOMPLETE',
        `At least ${event.minCompletion}% profile completion is required to register (currently ${pct}%).`,
        400
      );
    }
  }

  const existing = await repo.findExistingStudentRegistration(event.id, studentId);
  if (existing && (existing.status === 'PENDING' || existing.status === 'CONFIRMED')) {
    throw new AppError('ALREADY_REGISTERED', 'You are already registered for this event.', 409);
  }

  const rawAnswers = (body?.answers && typeof body.answers === 'object' ? body.answers : {}) as Record<string, unknown>;
  const answersToSave: Array<{ fieldId: string; value: string | null }> = [];
  for (const field of event.formFields || []) {
    const rawVal = rawAnswers[field.id];
    const valStr = rawVal === undefined || rawVal === null ? '' : String(rawVal).trim();
    if (field.isRequired && !valStr) {
      throw new AppError('VALIDATION_ERROR', `"${field.label}" is required.`, 400);
    }
    if (rawVal !== undefined) {
      answersToSave.push({ fieldId: field.id, value: valStr || null });
    }
  }

  const rawTeamId = typeof body?.teamId === 'string' ? body.teamId.trim() : '';
  const rawNewTeamName = typeof body?.newTeamName === 'string' ? body.newTeamName.trim() : '';

  if ((rawTeamId || rawNewTeamName) && !event.teamEnabled) {
    throw new AppError('TEAM_NOT_ENABLED', 'Team registration is not enabled for this event.', 400);
  }
  if (rawTeamId && rawNewTeamName) {
    throw new AppError('VALIDATION_ERROR', 'Choose an existing team or create a new team, not both.', 400);
  }

  let resolvedTeamId: string | null = null;
  if (rawTeamId) {
    const team = await repo.findTeamForEventRegistration(rawTeamId);
    if (!team) {
      throw new AppError('NOT_FOUND', 'Selected team not found.', 404);
    }
    const isMember = team.leaderId === studentId || team.members.some((m) => m.studentId === studentId);
    if (!isMember) {
      throw new AppError('FORBIDDEN', 'You must be a member of the selected team.', 403);
    }
    if (team.status === 'REJECTED') {
      throw new AppError('TEAM_REJECTED', 'Rejected teams cannot be used for registration.', 400);
    }
    if (team.eventId && team.eventId !== event.id) {
      throw new AppError('TEAM_EVENT_MISMATCH', 'This team is scoped to a different event.', 409);
    }
    if (team.members.length > event.teamMax) {
      throw new AppError(
        'TEAM_TOO_LARGE',
        `Team has ${team.members.length} members, exceeding the event limit of ${event.teamMax}.`,
        400
      );
    }
    resolvedTeamId = team.id;
  }

  const registration = await repo.upsertStudentEventRegistration({
    eventId: event.id,
    studentId,
    teamId: resolvedTeamId,
    newTeam: rawNewTeamName
      ? {
          name: rawNewTeamName.slice(0, 100),
          minMembers: event.teamMin,
          maxMembers: event.teamMax,
        }
      : undefined,
    answers: answersToSave,
  });

  ActivityService.logNonBlocking({
    eventId: event.id,
    category: 'APPLICATION',
    action: `Student registered for ${event.name}`,
    details: `${student.name} (${student.rollNo}) registered${registration.team ? ` with team "${registration.team.name}"` : ''}`,
    applicantName: student.name,
    userEmail: student.email || undefined,
    status: 'SUCCESS',
  });

  if (student.email) {
    void dispatchEmailTrigger(
      'EVENT_REGISTERED',
      {
        id: student.id,
        name: student.name,
        rollNo: student.rollNo,
        email: student.email,
        branch: student.branch,
        year: student.year,
        section: student.section,
      },
      { event_name: event.name },
    );
  }

  return {
    ...registration,
    eventTitle: registration.event?.name || event.name,
  };
}

export async function getAdminEventsList() {
  const events = await repo.findAdminEvents();
  return events.map((e) => ({
    ...e,
    registrationCount: e._count.registrations,
    submissionCount: e._count.submissions,
  }));
}

export async function getRegistrationsList(params: {
  eventId?: string;
  status?: string;
  year?: number;
  section?: string;
  team?: string;
  search?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, params.page || 1);
  const limit = Math.max(1, Math.min(100, params.limit || 25));
  const skip = (page - 1) * limit;

  const where: any = {};
  if (params.eventId && params.eventId !== 'all') {
    where.eventId = params.eventId;
  }
  if (params.status && params.status !== 'ALL') {
    where.status = params.status;
  }
  if (params.year && !isNaN(params.year)) {
    where.student = { ...(where.student || {}), year: params.year };
  }
  if (params.section && params.section !== 'ALL') {
    where.student = { ...(where.student || {}), section: params.section };
  }
  if (params.team === 'team') {
    where.teamId = { not: null };
  } else if (params.team === 'solo') {
    where.teamId = null;
  }
  if (params.search) {
    where.OR = [
      { student: { name: { contains: params.search, mode: 'insensitive' } } },
      { student: { rollNo: { contains: params.search, mode: 'insensitive' } } },
      { student: { email: { contains: params.search, mode: 'insensitive' } } },
      { team: { name: { contains: params.search, mode: 'insensitive' } } },
    ];
  }

  const statsFilter: any = params.eventId && params.eventId !== 'all' ? { eventId: params.eventId } : {};
  const teamStatsFilter: any = params.eventId && params.eventId !== 'all' ? { eventId: params.eventId } : {};
  const hasExtraFilter = Boolean(
    (params.status && params.status !== 'ALL') ||
    (params.year && !isNaN(params.year)) ||
    (params.section && params.section !== 'ALL') ||
    params.search
  );

  // Collapse 5 registration count() calls + 2 team count() calls into 2 groupBy queries.
  // Skip the separate filtered count() when no extra filter is active.
  const [filteredCount, registrations, regStatusGroups, teamStatusGroups] = await Promise.all([
    hasExtraFilter ? repo.countRegistrations(where) : Promise.resolve(null),
    repo.findRegistrations(where, skip, limit),
    repo.countRegistrationsByStatus(statsFilter),
    repo.countTeamsByStatus(teamStatsFilter),
  ]);

  const regCounts: Record<string, number> = {};
  for (const row of regStatusGroups) {
    regCounts[row.status] = row._count?._all ?? 0;
  }
  const statsConfirmed = regCounts.CONFIRMED || 0;
  const statsPending = regCounts.PENDING || 0;
  const statsWaitlisted = regCounts.WAITLISTED || 0;
  const statsCancelled = regCounts.CANCELLED || 0;
  const statsRejected = regCounts.REJECTED || 0;
  const statsTotal = statsConfirmed + statsPending + statsWaitlisted + statsCancelled + statsRejected;
  const total = filteredCount ?? statsTotal;

  let totalTeams = 0;
  let completedTeams = 0;
  for (const row of teamStatusGroups) {
    const count = row._count?._all ?? 0;
    totalTeams += count;
    if (row.status === 'COMPLETE') completedTeams += count;
  }

  // Reuse member student objects already loaded by findRegistrations before hitting the DB.
  const leaderMap = new Map<string, any>();
  const missingLeaderIds = new Set<string>();
  for (const reg of registrations) {
    const team = reg.team;
    if (!team?.leaderId) continue;
    const memberMatch = team.members?.find((m) => m.student?.id === team.leaderId)?.student;
    if (memberMatch) {
      leaderMap.set(team.leaderId, memberMatch);
    } else if (!leaderMap.has(team.leaderId)) {
      missingLeaderIds.add(team.leaderId);
    }
  }
  if (missingLeaderIds.size > 0) {
    const leaders = await repo.findStudentsByIds(Array.from(missingLeaderIds));
    for (const leader of leaders) {
      leaderMap.set(leader.id, leader);
    }
  }

  const enriched = registrations.map(reg => ({
    ...reg,
    team: reg.team
      ? {
          ...reg.team,
          leader: leaderMap.get(reg.team.leaderId) || null
        }
      : null
  }));

  return {
    registrations: enriched,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
    stats: {
      total: statsConfirmed + statsPending + statsWaitlisted + statsCancelled + statsRejected,
      confirmed: statsConfirmed,
      pending: statsPending,
      waitlisted: statsWaitlisted,
      cancelled: statsCancelled,
      rejected: statsRejected,
      totalTeams,
      completedTeams,
    }
  };
}

export async function exportRegistrationsWorkbook(params: {
  eventId?: string;
  status?: string;
  year?: number;
  section?: string;
}) {
  const where: any = {};
  if (params.eventId && params.eventId !== 'all') where.eventId = params.eventId;
  if (params.status && params.status !== 'ALL') where.status = params.status;
  if (params.year && !isNaN(params.year)) where.student = { ...(where.student || {}), year: params.year };
  if (params.section && params.section !== 'ALL') where.student = { ...(where.student || {}), section: params.section };

  const registrations = await repo.findRegistrationsForExport(where);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'ELITE Student Portal Admin';
  workbook.created = new Date();
  const worksheet = workbook.addWorksheet('Registrations');

  worksheet.columns = [
    { header: 'Registration ID', key: 'id', width: 28 },
    { header: 'Event', key: 'event', width: 25 },
    { header: 'Roll No', key: 'rollNo', width: 16 },
    { header: 'Student Name', key: 'name', width: 28 },
    { header: 'Email', key: 'email', width: 32 },
    { header: 'Year', key: 'year', width: 8 },
    { header: 'Section', key: 'section', width: 10 },
    { header: 'Branch', key: 'branch', width: 10 },
    { header: 'Team', key: 'team', width: 20 },
    { header: 'Status', key: 'status', width: 14 },
    { header: 'Registered At', key: 'registeredAt', width: 22 },
    { header: 'Answers', key: 'answers', width: 45 },
  ];

  const headerRow = worksheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FF0B192C' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFF1F5F9' }
  };
  headerRow.height = 24;

  registrations.forEach(r => {
    const answersText = r.answers.map(a => `${a.field?.label || 'Field'}: ${a.value || ''}`).join('; ');
    worksheet.addRow({
      id: r.id,
      event: r.event.name,
      rollNo: r.student.rollNo,
      name: r.student.name,
      email: r.student.email || '',
      year: r.student.year,
      section: r.student.section,
      branch: r.student.branch,
      team: r.team ? r.team.name : 'Solo',
      status: r.status,
      registeredAt: r.registeredAt.toISOString(),
      answers: answersText,
    });
  });

  return workbook;
}

export async function getRegistrationDetail(id: string) {
  const reg = await repo.findRegistrationById(id);
  if (!reg) {
    throw new AppError('NOT_FOUND', 'Registration not found', 404);
  }

  let leader = null;
  if (reg.team?.leaderId) {
    leader = await repo.findStudentById(reg.team.leaderId);
  }

  return {
    ...reg,
    team: reg.team ? { ...reg.team, leader } : null
  };
}

export async function updateRegistrationStatus(id: string, status: string, note?: string) {
  const allowed = ['PENDING', 'CONFIRMED', 'CANCELLED', 'REJECTED', 'WAITLISTED'];
  if (!allowed.includes(status)) {
    throw new AppError('INVALID_STATUS', `Status must be one of: ${allowed.join(', ')}`, 400);
  }

  const reg = await repo.findRegistrationById(id);
  if (!reg) {
    throw new AppError('NOT_FOUND', 'Registration not found', 404);
  }

  const updated = await repo.updateRegistration(id, { status: status as any });

  await ActivityService.log({
    eventId: reg.eventId,
    category: 'ADMIN',
    action: `Admin updated registration status to ${status}`,
    details: note || `Registration for ${reg.student.name} (${reg.student.rollNo}) set to ${status}`,
    applicantName: reg.student.name,
    userEmail: reg.student.email || undefined,
    status: 'SUCCESS'
  });

  return updated;
}

export async function deleteRegistration(id: string) {
  const reg = await repo.findRegistrationById(id);
  if (!reg) {
    throw new AppError('NOT_FOUND', 'Registration not found', 404);
  }

  await repo.deleteRegistrationWithAnswers(id);

  await ActivityService.log({
    eventId: reg.eventId,
    category: 'ADMIN',
    action: `Admin deleted registration`,
    details: `Registration for ${reg.student.name} (${reg.student.rollNo}) deleted`,
    applicantName: reg.student.name,
    userEmail: reg.student.email || undefined,
    status: 'SUCCESS'
  });

  return true;
}

export async function getTeamsList(params: {
  eventId?: string;
  status?: string;
  search?: string;
}) {
  const andConditions: any[] = [];
  if (params.eventId === 'standalone') {
    andConditions.push({ eventId: null });
  } else if (params.eventId && params.eventId !== 'all') {
    andConditions.push({ eventId: params.eventId });
  } else {
    andConditions.push({ OR: [{ eventId: null }, { eventId: { not: INTERNAL_EVENT_ID } }] });
  }
  if (params.status && params.status !== 'ALL') {
    andConditions.push({ status: params.status });
  }
  if (params.search) {
    andConditions.push({
      OR: [
        { name: { contains: params.search, mode: 'insensitive' } },
        { members: { some: { student: { name: { contains: params.search, mode: 'insensitive' } } } } },
        { members: { some: { student: { rollNo: { contains: params.search, mode: 'insensitive' } } } } },
      ],
    });
  }

  const where: any = andConditions.length === 1 ? andConditions[0] : { AND: andConditions };

  const teams = await repo.findTeams(where);
  const leaderMap = new Map<string, any>();
  const missingLeaderIds = new Set<string>();
  for (const t of teams) {
    if (!t.leaderId) continue;
    const memberMatch = t.members?.find((m) => m.student?.id === t.leaderId)?.student;
    if (memberMatch) {
      leaderMap.set(t.leaderId, memberMatch);
    } else if (!leaderMap.has(t.leaderId)) {
      missingLeaderIds.add(t.leaderId);
    }
  }
  if (missingLeaderIds.size > 0) {
    const leaders = await repo.findStudentsByIds(Array.from(missingLeaderIds));
    for (const leader of leaders) {
      leaderMap.set(leader.id, leader);
    }
  }

  return teams.map(t => ({
    ...t,
    leader: leaderMap.get(t.leaderId) || null
  }));
}

export async function getTeamDetailByAdmin(id: string) {
  const team = await repo.findTeamById(id);
  if (!team) {
    throw new AppError('NOT_FOUND', 'Team not found', 404);
  }
  const leader = team.leaderId ? await repo.findStudentById(team.leaderId) : null;
  return { ...team, leader };
}

export async function deleteTeamByAdmin(id: string) {
  const team = await repo.findTeamById(id);
  if (!team) {
    throw new AppError('NOT_FOUND', 'Team not found', 404);
  }

  await repo.deleteTeamByAdminTransaction(id);

  await ActivityService.log({
    eventId: team.eventId || INTERNAL_EVENT_ID,
    category: 'ADMIN',
    action: `Admin deleted team`,
    details: `Team "${team.name}" (${team.id}) deleted by admin`,
    status: 'SUCCESS',
  });

  return true;
}

export async function updateTeamStatus(id: string, status: string) {
  const allowed = ['FORMING', 'ACTIVE', 'COMPLETE', 'REJECTED'];
  if (!allowed.includes(status)) {
    throw new AppError('INVALID_STATUS', `Status must be one of: ${allowed.join(', ')}`, 400);
  }

  const team = await repo.updateTeam(id, { status: status as any });

  await ActivityService.log({
    eventId: team.eventId || INTERNAL_EVENT_ID,
    category: 'ADMIN',
    action: `Admin updated team status to ${status}`,
    details: `Team ${team.name} status updated to ${status}`,
    status: 'SUCCESS'
  });

  return team;
}

export async function removeTeamMember(teamId: string, studentId: string, reason?: string) {
  if (!studentId) {
    throw new AppError('MISSING_DATA', 'studentId is required', 400);
  }

  const team = await repo.findTeamById(teamId);
  if (!team) {
    throw new AppError('NOT_FOUND', 'Team not found', 404);
  }

  const member = await repo.findTeamMember(team.id, studentId);
  if (!member) {
    throw new AppError('NOT_FOUND', 'Student is not a member of this team', 404);
  }

  await repo.removeTeamMemberTransaction(member.id, team.eventId ?? null, studentId, team.id);

  await ActivityService.log({
    eventId: team.eventId || INTERNAL_EVENT_ID,
    category: 'ADMIN',
    action: `Admin removed member from team`,
    details: `Removed ${member.student.name} (${member.student.rollNo}) from ${team.name}. Reason: ${reason || 'Admin action'}`,
    applicantName: member.student.name,
    userEmail: member.student.email || undefined,
    status: 'SUCCESS'
  });

  return true;
}

// Portal Events Service
export async function getPortalEventsList() {
  const events = await repo.findPortalEvents();
  return events.map((e) => ({
    ...e,
    registrationCount: e._count.registrations,
    submissionCount: e._count.submissions,
  }));
}

export async function getPortalEventById(id: string) {
  if (isInternalEvent(id)) {
    throw new AppError('SYSTEM_RECORD', 'This is a system record, not an event.', 409);
  }

  const event = await repo.findPortalEventDetail(id);
  if (!event) {
    throw new AppError('NOT_FOUND', 'Event not found', 404);
  }
  return event;
}

export async function createPortalEvent(data: any) {
  const id = `${data.slug}-${Date.now().toString().slice(-4)}`;
  const event = await repo.createEventRecord({ id, ...data });
  invalidateStudentEventsCache();

  await notifyAllStudentsAboutEvent({
    id: event.id,
    name: event.name,
    description: event.description,
    slug: event.slug,
    eligibilityYears: event.eligibilityYears,
  });

  return event;
}

export async function updatePortalEvent(id: string, data: any) {
  if (isInternalEvent(id)) {
    throw new AppError('SYSTEM_RECORD', 'This is a system record, not an event.', 409);
  }

  const existing = await repo.findEventById(id);
  if (!existing) {
    throw new AppError('NOT_FOUND', 'Event not found', 404);
  }

  const mergedMin = data.teamMin ?? existing.teamMin;
  const mergedMax = data.teamMax ?? existing.teamMax;
  if (mergedMin > mergedMax) {
    throw new AppError('BAD_REQUEST', 'Maximum team members cannot be lower than the minimum.', 400);
  }

  const event = await repo.updateEventRecord(id, data);
  invalidateStudentEventsCache();
  return event;
}

export async function setPortalEventStatus(id: string, status: 'OPEN' | 'CLOSED' | 'ARCHIVED') {
  if (isInternalEvent(id)) {
    throw new AppError('SYSTEM_RECORD', 'This is a system record, not an event.', 409);
  }

  const existing = await repo.findEventByIdWithSelect(id, { id: true });
  if (!existing) {
    throw new AppError('NOT_FOUND', 'Event not found.', 404);
  }

  const event = await repo.updateEventRecord(id, { status });
  invalidateStudentEventsCache();

  if (status === 'OPEN') {
    await notifyAllStudentsAboutEvent({
      id: event.id,
      name: event.name,
      description: event.description,
      slug: event.slug,
      eligibilityYears: event.eligibilityYears,
    });
  }

  return event;
}

export async function deletePortalEvent(id: string, force?: boolean, adminEmail?: string) {
  if (isInternalEvent(id)) {
    throw new AppError('PROTECTED_EVENT', 'The internal submission event cannot be deleted.', 403);
  }

  const event = await repo.findEventByIdWithSelect(id, { id: true, name: true });
  if (!event) {
    throw new AppError('NOT_FOUND', 'Event not found', 404);
  }

  const dependents = await repo.countEventDependents(id);
  const totalDependents = Object.values(dependents).reduce((sum, n) => sum + n, 0);

  if (totalDependents > 0 && !force) {
    return {
      confirmationRequired: true as const,
      error: 'CONFIRMATION_REQUIRED',
      message: `This event has ${totalDependents} dependent record(s). Resend with { "force": true } to delete them.`,
      dependents,
    };
  }

  const deleted = await repo.deleteEventWithCascade(id, dependents);
  invalidateStudentEventsCache();

  await ActivityService.log({
    category: 'ADMIN',
    action: 'EVENT_DELETE',
    details: `Deleted event "${event.name}" (${id}) plus ${totalDependents} dependent records: ${JSON.stringify(dependents)}`,
    userEmail: adminEmail,
  });

  return { confirmationRequired: false as const, success: true, deleted, dependents };
}

export async function getPortalEventRegistrations(
  id: string,
  pagination?: { page?: number; limit?: number },
) {
  if (isInternalEvent(id)) {
    throw new AppError('SYSTEM_RECORD', 'This is a system record, not an event.', 409);
  }
  const page = Math.max(1, Math.floor(pagination?.page || 1));
  const limit = Math.min(200, Math.max(1, Math.floor(pagination?.limit || 50)));
  const skip = (page - 1) * limit;
  const [registrations, total] = await Promise.all([
    repo.findPortalEventRegistrations(id, { skip, take: limit }),
    repo.countPortalEventRegistrations(id),
  ]);
  return {
    registrations,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function createPortalEventFormField(eventId: string, body: any) {
  if (isInternalEvent(eventId)) {
    throw new AppError('SYSTEM_RECORD', 'This is a system record, not an event.', 409);
  }
  const { label, fieldType, isRequired, options, displayOrder } = body;
  return repo.createFormField({
    eventId,
    label: label || 'Field',
    fieldType: fieldType || 'text',
    isRequired: Boolean(isRequired),
    options: options || [],
    displayOrder: displayOrder || 0,
  });
}

export async function updatePortalEventFormField(eventId: string, fieldId: string, body: any) {
  if (isInternalEvent(eventId)) {
    throw new AppError('SYSTEM_RECORD', 'This is a system record, not an event.', 409);
  }
  const { label, fieldType, isRequired, options, displayOrder } = body;
  return repo.updateFormField(fieldId, {
    label,
    fieldType,
    isRequired: isRequired !== undefined ? Boolean(isRequired) : undefined,
    options,
    displayOrder,
  });
}

export async function deletePortalEventFormField(eventId: string, fieldId: string) {
  if (isInternalEvent(eventId)) {
    throw new AppError('SYSTEM_RECORD', 'This is a system record, not an event.', 409);
  }
  return repo.deleteFormField(fieldId);
}
