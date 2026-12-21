import * as repo from '../students.repository';
import { AppError } from '../../../utils/appError';
import { logger } from '../../../utils/logger';
import { DEFAULT_TEAM_MAX_MEMBERS, DEFAULT_TEAM_MIN_MEMBERS } from './teams.service';

function notifyTeamSafe(input: {
  studentId: string;
  title: string;
  message: string;
  actionUrl?: string;
}) {
  if (typeof (repo as any).createNotification !== 'function') return;
  try {
    const res = repo.createNotification({
      studentId: input.studentId,
      type: 'TEAM',
      title: input.title,
      message: input.message,
      actionUrl: input.actionUrl ?? '/teams',
    });
    if (res && typeof (res as Promise<unknown>).catch === 'function') {
      (res as Promise<unknown>).catch((err) => {
        logger.warn('[teamInvitations.service] Notification failed:', { error: err });
      });
    }
  } catch (err) {
    logger.warn('[teamInvitations.service] Notification failed:', { error: err });
  }
}

export async function inviteTeamMember(teamId: string, studentId: string, rollNo: string) {
  try {
    const team: any =
      (await repo.findTeamWithDetails(teamId).catch(() => null)) ??
      (await repo.findTeamById(teamId));
    if (!team) {
      throw new AppError('NOT_FOUND', 'Team not found', 404);
    }
    if (team.leaderId !== studentId) {
      throw new AppError('FORBIDDEN', 'Only the team lead can invite members.', 403);
    }

    const maxMembers = team.event?.teamEnabled
      ? team.event.teamMax
      : (team.maxMembers ?? DEFAULT_TEAM_MAX_MEMBERS);
    const currentMembers: Array<{ studentId: string }> = Array.isArray(team.members) ? team.members : [];
    if (currentMembers.length >= maxMembers) {
      throw new AppError(
        'TEAM_FULL',
        `Team has reached its maximum size of ${maxMembers} members.`,
        409
      );
    }

    const student = await repo.findStudentByRollNoOnly(rollNo);
    if (!student) {
      throw new AppError('NOT_FOUND', 'Student not found', 404);
    }
    if (student.status && student.status !== 'ACTIVE') {
      throw new AppError('NOT_ACTIVE', 'This student account is no longer active.', 400);
    }

    if (student.id === team.leaderId) {
      throw new AppError('SELF_INVITE', 'You are already the leader of this team.', 400);
    }

    if (currentMembers.some((m) => m.studentId === student.id)) {
      throw new AppError('ALREADY_MEMBER', 'This student is already a member of this team.', 409);
    }

    if (
      team.eventId &&
      Array.isArray(team.event?.eligibilityYears) &&
      team.event.eligibilityYears.length > 0 &&
      typeof student.year === 'number' &&
      !team.event.eligibilityYears.includes(student.year)
    ) {
      throw new AppError(
        'NOT_ELIGIBLE',
        'This student is not in an eligible academic year for the linked event.',
        400
      );
    }

    if (team.eventId && typeof (repo as any).findStudentTeamInEvent === 'function') {
      const otherTeam = await repo.findStudentTeamInEvent(student.id, team.eventId).catch(() => null);
      if (otherTeam && otherTeam.id !== team.id) {
        throw new AppError(
          'ALREADY_IN_TEAM',
          `This student is already in another team ("${otherTeam.name}") for this event.`,
          409
        );
      }
    }

    const existing = await repo.findTeamInvitation(team.id, student.id);
    if (existing?.status === 'PENDING') {
      return { status: 200, invite: existing };
    }

    const invite = await repo.upsertTeamInvitationRecord(team.id, student.id);

    notifyTeamSafe({
      studentId: student.id,
      title: `Team invitation: ${team.name}`,
      message: team.event?.name
        ? `You have been invited to join "${team.name}" for ${team.event.name}.`
        : `You have been invited to join project team "${team.name}".`,
      actionUrl: '/teams',
    });

    return { status: 201, invite };
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    logger.error(`[teamInvitations.service:inviteTeamMember] teamId=${teamId} studentId=${studentId}:`, { error: err });
    throw new AppError('SERVER_ERROR', 'An unexpected error occurred. Please try again later.', 500);
  }
}

export async function getTeamInvitations(studentId: string) {
  try {
    return await repo.findStudentPendingInvitations(studentId);
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    logger.error(`[teamInvitations.service:getTeamInvitations] studentId=${studentId}:`, { error: err });
    throw new AppError('SERVER_ERROR', 'An unexpected error occurred. Please try again later.', 500);
  }
}

export async function acceptTeamInvitation(inviteId: string, studentId: string) {
  try {
    const student = await repo.findStudentStatus(studentId);
    if (!student || student.status !== 'ACTIVE') {
      throw new AppError('NOT_ACTIVE', 'Your account is no longer active for this activity.', 403);
    }

    const invite = await repo.findTeamInvitationById(inviteId, studentId);
    if (!invite) throw new AppError('NOT_FOUND', 'Invitation not found', 404);

    if (invite.status !== 'PENDING') {
      throw new AppError(
        'ALREADY_RESPONDED',
        invite.status === 'ACCEPTED'
          ? 'This invitation has already been accepted.'
          : 'This invitation is no longer pending.',
        409
      );
    }

    const team: any = await repo.findTeamWithDetails(invite.teamId);
    if (!team) {
      throw new AppError('TEAM_NOT_FOUND', 'This team no longer exists.', 404);
    }
    {
      const maxMembers = team.event?.teamEnabled
        ? team.event.teamMax
        : (team.maxMembers ?? DEFAULT_TEAM_MAX_MEMBERS);
      const currentCount = Array.isArray(team.members) ? team.members.length : 0;
      if (currentCount >= maxMembers) {
        throw new AppError(
          'TEAM_FULL',
          `This team is already full (${maxMembers} members maximum).`,
          409
        );
      }
      if (team.eventId && typeof (repo as any).findStudentTeamInEvent === 'function') {
        const otherTeam = await repo.findStudentTeamInEvent(studentId, team.eventId);
        if (otherTeam && otherTeam.id !== team.id) {
          throw new AppError(
            'ALREADY_IN_TEAM',
            `You are already in team "${otherTeam.name}" for this event.`,
            409
          );
        }
      }
    }

    const accepted = await repo.acceptTeamInvitationTransaction(invite.id, invite.teamId, invite.studentId);
    if (!accepted) {
      throw new AppError('INVALID_INVITE', 'Invitation has already been responded to.', 409);
    }

    if (team) {
      const minMembers = team.event?.teamEnabled
        ? team.event.teamMin
        : (team.minMembers ?? DEFAULT_TEAM_MIN_MEMBERS);
      const nextCount = (Array.isArray(team.members) ? team.members.length : 0) + 1;
      if (team.status === 'FORMING' && nextCount >= minMembers) {
        await repo.updateTeamRecord(team.id, { status: 'ACTIVE' }).catch(() => undefined);
      }
      if (team.eventId) {
        await repo.linkRegistrationTeamIfUnset(team.eventId, studentId, team.id).catch(() => undefined);
      }
      notifyTeamSafe({
        studentId: team.leaderId,
        title: `Invitation accepted: ${team.name}`,
        message: `${student.name || 'A student'} joined your team "${team.name}".`,
        actionUrl: '/teams',
      });
    }

    return { message: 'Accepted' };
  } catch (err: any) {
    if (err.code === 'P2002') {
      throw new AppError('ALREADY_MEMBER', 'You are already a member of this team.', 409);
    }
    if (err instanceof AppError) throw err;
    logger.error(`[teamInvitations.service:acceptTeamInvitation] inviteId=${inviteId} studentId=${studentId}:`, { error: err });
    throw new AppError('SERVER_ERROR', 'An unexpected error occurred. Please try again later.', 500);
  }
}

export async function declineTeamInvitation(inviteId: string, studentId: string) {
  try {
    const updated = await repo.declineTeamInvitationRecord(inviteId, studentId);
    if (updated.count === 0) {
      throw new AppError('NOT_FOUND', 'Not found', 404);
    }
    return { message: 'Declined' };
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    logger.error(`[teamInvitations.service:declineTeamInvitation] inviteId=${inviteId} studentId=${studentId}:`, { error: err });
    throw new AppError('SERVER_ERROR', 'An unexpected error occurred. Please try again later.', 500);
  }
}
