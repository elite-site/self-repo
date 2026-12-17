import * as repo from '../students.repository';
import { INTERNAL_EVENT_ID } from '../../../config/constants';
import { AppError } from '../../../utils/appError';
import { logger } from '../../../utils/logger';

export const DEFAULT_TEAM_MIN_MEMBERS = 2;
export const DEFAULT_TEAM_MAX_MEMBERS = 6;

export interface CreateTeamInput {
  name: string;
  eventId?: string;
  description?: string | null;
  minMembers?: number;
  maxMembers?: number;
}

export interface UpdateTeamInput {
  name?: string;
  description?: string | null;
  eventId?: string | null;
  minMembers?: number;
  maxMembers?: number;
}

function sendTeamNotificationSafe(input: {
  studentId: string;
  title: string;
  message: string;
  actionUrl?: string;
}) {
  void Promise.resolve(
    repo.createNotification({
      studentId: input.studentId,
      type: 'TEAM',
      title: input.title,
      message: input.message,
      actionUrl: input.actionUrl ?? '/teams',
    })
  ).catch((err) => {
    logger.warn('[teams.service] Failed to send team notification:', { error: err });
  });
}

function enrichTeam(t: any, studentId: string) {
  const isStandalone = !t.eventId;
  const minMembers = t.event?.teamEnabled ? t.event.teamMin : (t.minMembers ?? DEFAULT_TEAM_MIN_MEMBERS);
  const maxMembers = t.event?.teamEnabled ? t.event.teamMax : (t.maxMembers ?? DEFAULT_TEAM_MAX_MEMBERS);
  return {
    ...t,
    isLeader: t.leaderId === studentId,
    isStandalone,
    minMembers,
    maxMembers,
  };
}

export async function getTeams(studentId: string) {
  try {
    const teams = await repo.findTeamsForStudent(studentId, INTERNAL_EVENT_ID);
    return teams.map((t) => enrichTeam(t, studentId));
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    logger.error(`[teams.service:getTeams] studentId=${studentId}:`, { error: err });
    throw new AppError('SERVER_ERROR', 'An unexpected error occurred. Please try again later.', 500);
  }
}

export async function createTeam(
  studentId: string,
  nameOrInput: string | CreateTeamInput,
  legacyEventId?: string
) {
  try {
    const input: CreateTeamInput =
      typeof nameOrInput === 'string'
        ? { name: nameOrInput, eventId: legacyEventId }
        : nameOrInput;

    const student = await repo.findStudentStatus(studentId);
    if (!student || student.status !== 'ACTIVE') {
      throw new AppError('NOT_ACTIVE', 'Your account is no longer active for this activity.', 403);
    }

    let targetEventId: string | null = null;
    let minMembers = input.minMembers ?? DEFAULT_TEAM_MIN_MEMBERS;
    let maxMembers = input.maxMembers ?? DEFAULT_TEAM_MAX_MEMBERS;

    if (input.eventId) {
      const existingEvent = await repo.findEventById(input.eventId);
      if (!existingEvent || existingEvent.id === INTERNAL_EVENT_ID) {
        throw new AppError('NOT_FOUND', 'Event not found', 404);
      }
      if (existingEvent.status && existingEvent.status !== 'OPEN') {
        throw new AppError('EVENT_CLOSED', 'This event is not currently open for team formation.', 400);
      }
      if (existingEvent.teamEnabled === false) {
        throw new AppError('TEAM_NOT_ENABLED', 'Team formation is not enabled for this event.', 400);
      }
      if (
        Array.isArray(existingEvent.eligibilityYears) &&
        existingEvent.eligibilityYears.length > 0 &&
        typeof student.year === 'number' &&
        !existingEvent.eligibilityYears.includes(student.year)
      ) {
        throw new AppError('NOT_ELIGIBLE', 'Your academic year is not eligible for this event.', 403);
      }

      if (typeof (repo as any).findStudentTeamInEvent === 'function') {
        const existingTeam = await repo.findStudentTeamInEvent(studentId, existingEvent.id).catch(() => null);
        if (existingTeam) {
          throw new AppError(
            'ALREADY_IN_TEAM',
            `You are already in team "${existingTeam.name}" for this event.`,
            409
          );
        }
      }

      targetEventId = existingEvent.id;
      minMembers = existingEvent.teamMin ?? DEFAULT_TEAM_MIN_MEMBERS;
      maxMembers = existingEvent.teamMax ?? DEFAULT_TEAM_MAX_MEMBERS;
    }

    const created = await repo.createTeamWithMember({
      name: input.name,
      eventId: targetEventId,
      description: input.description ?? null,
      leaderId: studentId,
      minMembers,
      maxMembers,
    });

    return enrichTeam(created, studentId);
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    logger.error(`[teams.service:createTeam] studentId=${studentId}:`, { error: err });
    throw new AppError('SERVER_ERROR', 'An unexpected error occurred. Please try again later.', 500);
  }
}

export async function updateTeam(teamId: string, studentId: string, input: UpdateTeamInput) {
  try {
    const team = await repo.findTeamWithDetails(teamId);
    if (!team) {
      throw new AppError('NOT_FOUND', 'Team not found', 404);
    }
    if (team.leaderId !== studentId) {
      throw new AppError('FORBIDDEN', 'Only the team lead can update this team.', 403);
    }

    const updateData: UpdateTeamInput & { status?: 'FORMING' | 'ACTIVE' | 'COMPLETE' | 'REJECTED' } = {};
    if (input.name !== undefined) updateData.name = input.name;
    if (input.description !== undefined) updateData.description = input.description;

    let nextMin = input.minMembers ?? team.minMembers ?? DEFAULT_TEAM_MIN_MEMBERS;
    let nextMax = input.maxMembers ?? team.maxMembers ?? DEFAULT_TEAM_MAX_MEMBERS;

    if (input.eventId !== undefined) {
      if (input.eventId === null) {
        updateData.eventId = null;
        nextMin = Math.min(Math.max(nextMin, 2), 6);
        nextMax = Math.min(Math.max(nextMax, nextMin), 6);
      } else {
        const event = await repo.findEventById(input.eventId);
        if (!event || event.id === INTERNAL_EVENT_ID) {
          throw new AppError('NOT_FOUND', 'Event not found', 404);
        }
        if (event.status !== 'OPEN') {
          throw new AppError('EVENT_CLOSED', 'This event is not open.', 400);
        }
        if (!event.teamEnabled) {
          throw new AppError('TEAM_NOT_ENABLED', 'Team formation is not enabled for this event.', 400);
        }
        if (team.members.length > event.teamMax) {
          throw new AppError(
            'TEAM_TOO_LARGE',
            `This team has ${team.members.length} members, exceeding the event limit of ${event.teamMax}.`,
            400
          );
        }
        updateData.eventId = event.id;
        nextMin = event.teamMin;
        nextMax = event.teamMax;
      }
    }

    if (nextMin > nextMax) {
      throw new AppError('VALIDATION_ERROR', 'Maximum team members cannot be lower than minimum.', 400);
    }
    if (team.members.length > nextMax) {
      throw new AppError(
        'VALIDATION_ERROR',
        `Cannot set maximum members below current member count (${team.members.length}).`,
        400
      );
    }

    updateData.minMembers = nextMin;
    updateData.maxMembers = nextMax;

    const updated = await repo.updateTeamRecord(teamId, updateData);
    return enrichTeam(updated, studentId);
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    logger.error(`[teams.service:updateTeam] teamId=${teamId} studentId=${studentId}:`, { error: err });
    throw new AppError('SERVER_ERROR', 'An unexpected error occurred. Please try again later.', 500);
  }
}

export async function leaveTeam(teamId: string, studentId: string) {
  try {
    const team = await repo.findTeamWithDetails(teamId);
    if (!team) {
      throw new AppError('NOT_FOUND', 'Team not found', 404);
    }
    if (team.leaderId === studentId) {
      throw new AppError(
        'LEADER_CANNOT_LEAVE',
        'Team leaders cannot leave their own team. Remove the team instead.',
        400
      );
    }
    const member = team.members.find((m) => m.studentId === studentId);
    if (!member) {
      throw new AppError('NOT_FOUND', 'You are not a member of this team.', 404);
    }

    await repo.removeTeamMemberByStudentTransaction(team.id, studentId, team.eventId);

    if (team.members.length - 1 < (team.minMembers ?? DEFAULT_TEAM_MIN_MEMBERS) && team.status === 'ACTIVE') {
      await repo.updateTeamRecord(team.id, { status: 'FORMING' }).catch(() => undefined);
    }

    const actorName = member.student?.name || 'A teammate';
    sendTeamNotificationSafe({
      studentId: team.leaderId,
      title: `Member left ${team.name}`,
      message: `${actorName} left your team "${team.name}".`,
    });

    return { success: true, message: `You left team "${team.name}".` };
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    logger.error(`[teams.service:leaveTeam] teamId=${teamId} studentId=${studentId}:`, { error: err });
    throw new AppError('SERVER_ERROR', 'An unexpected error occurred. Please try again later.', 500);
  }
}

export async function removeMemberByLeader(
  teamId: string,
  leaderId: string,
  targetStudentId: string
) {
  try {
    const team = await repo.findTeamWithDetails(teamId);
    if (!team) {
      throw new AppError('NOT_FOUND', 'Team not found', 404);
    }
    if (team.leaderId !== leaderId) {
      throw new AppError('FORBIDDEN', 'Only the team lead can remove members.', 403);
    }
    if (targetStudentId === leaderId) {
      throw new AppError('VALIDATION_ERROR', 'Team leader cannot be removed. Delete the team instead.', 400);
    }

    const member = team.members.find((m) => m.studentId === targetStudentId);
    if (!member) {
      throw new AppError('NOT_FOUND', 'Student is not a member of this team.', 404);
    }

    await repo.removeTeamMemberByStudentTransaction(team.id, targetStudentId, team.eventId);

    if (team.members.length - 1 < (team.minMembers ?? DEFAULT_TEAM_MIN_MEMBERS) && team.status === 'ACTIVE') {
      await repo.updateTeamRecord(team.id, { status: 'FORMING' }).catch(() => undefined);
    }

    sendTeamNotificationSafe({
      studentId: targetStudentId,
      title: `Removed from ${team.name}`,
      message: `You were removed from team "${team.name}" by the team leader.`,
    });

    return {
      success: true,
      message: `${member.student?.name || 'Member'} removed from "${team.name}".`,
    };
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    logger.error(`[teams.service:removeMemberByLeader] teamId=${teamId} leaderId=${leaderId}:`, { error: err });
    throw new AppError('SERVER_ERROR', 'An unexpected error occurred. Please try again later.', 500);
  }
}

export async function deleteTeam(id: string, studentId: string) {
  try {
    const team = await repo.findTeamWithMembers(id);
    if (!team) {
      throw new AppError('NOT_FOUND', 'Team not found', 404);
    }
    if (team.leaderId !== studentId) {
      throw new AppError('FORBIDDEN', 'Only the team lead can remove this team.', 403);
    }

    await repo.deleteTeamTransaction(team.id);

    for (const m of team.members) {
      if (m.studentId !== studentId) {
        sendTeamNotificationSafe({
          studentId: m.studentId,
          title: `Team disbanded: ${team.name}`,
          message: `Team "${team.name}" was dissolved by the team leader.`,
        });
      }
    }

    return {
      success: true,
      message: `Team "${team.name}" has been removed.`,
      removedMembers: team.members.length,
    };
  } catch (err: any) {
    if (err.code === 'P2025') {
      throw new AppError('NOT_FOUND', 'Team not found', 404);
    }
    if (err instanceof AppError) throw err;
    logger.error(`[teams.service:deleteTeam] id=${id} studentId=${studentId}:`, { error: err });
    throw new AppError('SERVER_ERROR', 'An unexpected error occurred. Please try again later.', 500);
  }
}
