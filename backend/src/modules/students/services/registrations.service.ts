import * as repo from '../students.repository';
import { ActivityService } from '../../admin/services/activity.service';
import { INTERNAL_EVENT_ID } from '../../../config/constants';
import { AppError } from '../../../utils/appError';
import { logger } from '../../../utils/logger';

export async function getRegistrations(studentId: string) {
  try {
    const registrations = await repo.findStudentEventRegistrations(studentId, INTERNAL_EVENT_ID);

    return registrations.map((r) => ({
      ...r,
      eventTitle: r.event?.name || '',
      status: r.status,
      registeredAt: r.registeredAt,
    }));
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    logger.error(`[registrations.service:getRegistrations] studentId=${studentId}:`, { error: err });
    throw new AppError('SERVER_ERROR', 'An unexpected error occurred. Please try again later.', 500);
  }
}

export async function getRegistrationById(id: string, studentId: string) {
  try {
    const reg = await repo.findRegistrationById(id);

    if (!reg || reg.studentId !== studentId) {
      throw new AppError('NOT_FOUND', 'Registration not found', 404);
    }

    return {
      ...reg,
      eventTitle: reg.event?.name || '',
      status: reg.status,
      registeredAt: reg.registeredAt,
    };
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    logger.error(`[registrations.service:getRegistrationById] id=${id} studentId=${studentId}:`, { error: err });
    throw new AppError('SERVER_ERROR', 'An unexpected error occurred. Please try again later.', 500);
  }
}

export async function attachTeamToRegistration(
  id: string,
  studentId: string,
  teamId: string | null
) {
  try {
    const reg = await repo.findRegistrationById(id);
    if (!reg || reg.studentId !== studentId) {
      throw new AppError('NOT_FOUND', 'Registration not found', 404);
    }
    if (reg.status === 'CANCELLED' || reg.status === 'REJECTED') {
      throw new AppError('INVALID_STATE', 'Cannot change team on an inactive registration.', 409);
    }

    if (teamId === null) {
      const updated = await repo.updateRegistrationTeam(reg.id, null);
      return {
        ...updated,
        eventTitle: updated.event?.name || '',
      };
    }

    if (!reg.event?.teamEnabled) {
      throw new AppError('TEAM_NOT_ENABLED', 'Team registration is not enabled for this event.', 400);
    }

    const team = await repo.findTeamWithDetails(teamId);
    if (!team) {
      throw new AppError('NOT_FOUND', 'Team not found', 404);
    }
    const isMember = team.leaderId === studentId || team.members.some((m) => m.studentId === studentId);
    if (!isMember) {
      throw new AppError('FORBIDDEN', 'You must be a member of the team to attach it.', 403);
    }
    if (team.status === 'REJECTED') {
      throw new AppError('TEAM_REJECTED', 'Rejected teams cannot be used for event registrations.', 400);
    }
    if (team.eventId && team.eventId !== reg.eventId) {
      throw new AppError('TEAM_EVENT_MISMATCH', 'This team is scoped to a different event.', 409);
    }
    if (team.members.length > reg.event.teamMax) {
      throw new AppError(
        'TEAM_TOO_LARGE',
        `Team size (${team.members.length}) exceeds the maximum of ${reg.event.teamMax} for this event.`,
        400
      );
    }

    const updated = await repo.updateRegistrationTeam(reg.id, team.id);
    return {
      ...updated,
      eventTitle: updated.event?.name || '',
    };
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    logger.error(`[registrations.service:attachTeamToRegistration] id=${id} studentId=${studentId}:`, { error: err });
    throw new AppError('SERVER_ERROR', 'An unexpected error occurred. Please try again later.', 500);
  }
}

export async function cancelRegistration(id: string, studentId: string) {
  try {
    const existing = await repo.findRegistrationForCancel(id, studentId);
    if (!existing) {
      throw new AppError('NOT_FOUND', 'Not found', 404);
    }

    const updated = await repo.updateRegistrationStatus(existing.id, 'CANCELLED');

    ActivityService.logNonBlocking({
      eventId: existing.eventId,
      category: 'APPLICATION',
      action: `Student cancelled registration for ${existing.event?.name || 'event'}`,
      details: `Student ${existing.student?.name || studentId} cancelled registration`,
      applicantName: existing.student?.name || undefined,
      userEmail: existing.student?.email || undefined,
      status: 'INFO',
    });

    return { message: 'Cancelled successfully', registration: updated };
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    logger.error(`[registrations.service:cancelRegistration] id=${id} studentId=${studentId}:`, { error: err });
    throw new AppError('SERVER_ERROR', 'An unexpected error occurred. Please try again later.', 500);
  }
}
