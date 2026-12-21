import { prisma } from '../../infrastructure/prisma';
import type { Prisma } from '@prisma/client';
import { EXCLUDE_INTERNAL_EVENT } from '../../config/constants';

export async function findOpenEvents(take: number = 100) {
  return prisma.event.findMany({
    where: {
      status: 'OPEN',
      ...EXCLUDE_INTERNAL_EVENT,
    },
    orderBy: { createdAt: 'desc' },
    take,
  });
}

export async function findEventByIdOrSlug(idOrSlug: string) {
  return prisma.event.findFirst({
    where: {
      OR: [
        { id: idOrSlug },
        { slug: idOrSlug },
      ],
    },
    include: {
      formFields: { orderBy: { displayOrder: 'asc' } },
    },
  });
}

export async function findAdminEvents() {
  return prisma.event.findMany({
    where: EXCLUDE_INTERNAL_EVENT,
    orderBy: { createdAt: 'asc' },
    include: {
      _count: {
        select: { registrations: true, submissions: true },
      },
    },
  });
}

export async function findPortalEvents() {
  return prisma.event.findMany({
    where: EXCLUDE_INTERNAL_EVENT,
    orderBy: { createdAt: 'desc' },
    include: {
      _count: {
        select: { registrations: true, submissions: true },
      },
    },
  });
}

export async function findPortalEventDetail(id: string) {
  return prisma.event.findUnique({
    where: { id },
    include: {
      formFields: { orderBy: { displayOrder: 'asc' } },
      teams: { include: { members: { include: { student: true } } } },
      _count: { select: { registrations: true } },
    },
  });
}

export async function findEventById(id: string) {
  return prisma.event.findUnique({
    where: { id },
  });
}

export async function findEventByIdWithSelect(id: string, select: Prisma.EventSelect) {
  return prisma.event.findUnique({
    where: { id },
    select,
  });
}

export async function createEventRecord(data: any) {
  return prisma.event.create({ data });
}

export async function updateEventRecord(id: string, data: any) {
  return prisma.event.update({
    where: { id },
    data,
  });
}

// Registrations
export async function countRegistrations(where: Prisma.EventRegistrationWhereInput) {
  return prisma.eventRegistration.count({ where });
}

export async function countRegistrationsByStatus(where: Prisma.EventRegistrationWhereInput) {
  return prisma.eventRegistration.groupBy({
    by: ['status'],
    where,
    _count: { _all: true },
  });
}

export async function findRegistrations(where: Prisma.EventRegistrationWhereInput, skip: number, take: number) {
  return prisma.eventRegistration.findMany({
    where,
    skip,
    take,
    orderBy: { registeredAt: 'desc' },
    include: {
      student: true,
      event: true,
      team: {
        include: {
          members: {
            include: {
              student: {
                select: { id: true, rollNo: true, name: true, email: true, year: true, section: true, branch: true }
              }
            }
          }
        }
      },
      answers: {
        include: {
          field: true
        }
      }
    }
  });
}

export async function findRegistrationsForExport(where: Prisma.EventRegistrationWhereInput) {
  return prisma.eventRegistration.findMany({
    where,
    orderBy: { registeredAt: 'desc' },
    include: {
      student: true,
      event: true,
      team: true,
      answers: { include: { field: true } }
    }
  });
}

export async function findRegistrationById(id: string) {
  return prisma.eventRegistration.findUnique({
    where: { id },
    include: {
      student: true,
      event: true,
      team: {
        include: {
          members: {
            include: {
              student: {
                select: { id: true, rollNo: true, name: true, email: true, year: true, section: true, branch: true }
              }
            }
          },
          invitations: {
            include: {
              student: {
                select: { id: true, rollNo: true, name: true, email: true }
              }
            }
          }
        }
      },
      answers: {
        include: {
          field: true
        }
      }
    }
  });
}

export async function updateRegistration(id: string, data: Prisma.EventRegistrationUpdateInput) {
  return prisma.eventRegistration.update({
    where: { id },
    data,
    include: {
      student: true,
      event: true,
      team: true,
      answers: { include: { field: true } }
    }
  });
}

export async function deleteRegistrationWithAnswers(id: string) {
  return prisma.$transaction([
    prisma.registrationAnswer.deleteMany({
      where: { registrationId: id }
    }),
    prisma.eventRegistration.delete({
      where: { id }
    })
  ]);
}

// Teams
export async function countTeams(where: Prisma.TeamWhereInput) {
  return prisma.team.count({ where });
}

export async function countTeamsByStatus(where: Prisma.TeamWhereInput) {
  return prisma.team.groupBy({
    by: ['status'],
    where,
    _count: { _all: true },
  });
}

export async function findTeams(where: Prisma.TeamWhereInput) {
  return prisma.team.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: 500,
    include: {
      event: true,
      members: {
        include: {
          student: {
            select: { id: true, rollNo: true, name: true, email: true, year: true, section: true, branch: true }
          }
        }
      },
      invitations: {
        include: {
          student: {
            select: { id: true, rollNo: true, name: true, email: true }
          }
        }
      },
      registrations: {
        include: {
          student: {
            select: { id: true, rollNo: true, name: true }
          }
        }
      },
      projects: {
        select: {
          id: true,
          title: true,
          status: true,
          isPublic: true,
          githubUrl: true,
          driveVideoUrl: true,
          technologies: true,
          studentId: true,
        },
        orderBy: { createdAt: 'desc' },
      },
    }
  });
}

export async function updateTeam(id: string, data: Prisma.TeamUpdateInput) {
  return prisma.team.update({
    where: { id },
    data,
    include: {
      event: true,
      members: { include: { student: true } }
    }
  });
}

export async function findTeamById(id: string) {
  return prisma.team.findUnique({
    where: { id },
    include: {
      event: true,
      members: {
        include: {
          student: {
            select: { id: true, rollNo: true, name: true, email: true, year: true, section: true, branch: true },
          },
        },
      },
      invitations: {
        include: {
          student: { select: { id: true, rollNo: true, name: true, email: true } },
        },
      },
      registrations: {
        include: {
          event: { select: { id: true, name: true } },
          student: { select: { id: true, rollNo: true, name: true } },
        },
      },
      projects: {
        select: {
          id: true,
          title: true,
          status: true,
          isPublic: true,
          githubUrl: true,
          driveVideoUrl: true,
          technologies: true,
          studentId: true,
        },
      },
    },
  });
}

export async function deleteTeamByAdminTransaction(teamId: string) {
  const ops: any[] = [];
  if ((prisma as any).project?.updateMany) {
    ops.push(prisma.project.updateMany({ where: { teamId }, data: { teamId: null } }));
  }
  ops.push(
    prisma.eventRegistration.updateMany({ where: { teamId }, data: { teamId: null } }),
    prisma.teamInvitation.deleteMany({ where: { teamId } }),
    prisma.teamMember.deleteMany({ where: { teamId } }),
    prisma.team.delete({ where: { id: teamId } })
  );
  return prisma.$transaction(ops);
}

export async function findTeamMember(teamId: string, studentId: string) {
  return prisma.teamMember.findFirst({
    where: { teamId, studentId },
    include: { student: true }
  });
}

export async function removeTeamMemberTransaction(
  memberId: string,
  eventId: string | null,
  studentId: string,
  teamId: string
) {
  return prisma.$transaction([
    prisma.teamMember.delete({
      where: { id: memberId }
    }),
    prisma.eventRegistration.updateMany({
      where: {
        studentId,
        teamId,
        ...(eventId ? { eventId } : {}),
      },
      data: { teamId: null }
    })
  ]);
}

// Student Event Registration helpers
export async function findStudentForRegistration(studentId: string) {
  return prisma.student.findUnique({
    where: { id: studentId },
    select: {
      id: true,
      name: true,
      rollNo: true,
      email: true,
      year: true,
      branch: true,
      section: true,
      status: true,
      profile: {
        select: {
          biography: true,
          photoDriveId: true,
          githubUrl: true,
          linkedinUrl: true,
          skills: { select: { id: true } },
        },
      },
      introVideos: { where: { isActive: true }, take: 1, select: { id: true } },
      resumes: { where: { isActive: true }, take: 1, select: { id: true } },
    },
  });
}

export async function findExistingStudentRegistration(eventId: string, studentId: string) {
  return prisma.eventRegistration.findUnique({
    where: { eventId_studentId: { eventId, studentId } },
  });
}

export async function findTeamForEventRegistration(teamId: string) {
  return prisma.team.findUnique({
    where: { id: teamId },
    include: {
      members: { select: { studentId: true } },
    },
  });
}

export async function upsertStudentEventRegistration(params: {
  eventId: string;
  studentId: string;
  teamId: string | null;
  newTeam?: { name: string; minMembers: number; maxMembers: number };
  answers: Array<{ fieldId: string; value: string | null }>;
}) {
  return prisma.$transaction(async (tx) => {
    let resolvedTeamId = params.teamId;
    if (!resolvedTeamId && params.newTeam) {
      const createdTeam = await tx.team.create({
        data: {
          eventId: params.eventId,
          name: params.newTeam.name,
          leaderId: params.studentId,
          minMembers: params.newTeam.minMembers,
          maxMembers: params.newTeam.maxMembers,
          members: { create: { studentId: params.studentId } },
        },
      });
      resolvedTeamId = createdTeam.id;
    }

    const registration = await tx.eventRegistration.upsert({
      where: {
        eventId_studentId: {
          eventId: params.eventId,
          studentId: params.studentId,
        },
      },
      update: {
        status: 'PENDING',
        teamId: resolvedTeamId,
        registeredAt: new Date(),
      },
      create: {
        eventId: params.eventId,
        studentId: params.studentId,
        status: 'PENDING',
        teamId: resolvedTeamId,
      },
      include: {
        event: {
          select: { id: true, name: true, type: true, eventDate: true, registrationEnd: true, status: true },
        },
        team: {
          select: { id: true, name: true, status: true },
        },
      },
    });

    for (const ans of params.answers) {
      await tx.registrationAnswer.upsert({
        where: {
          registrationId_fieldId: {
            registrationId: registration.id,
            fieldId: ans.fieldId,
          },
        },
        update: { value: ans.value },
        create: {
          registrationId: registration.id,
          fieldId: ans.fieldId,
          value: ans.value,
        },
      });
    }

    return registration;
  });
}

// Students helper
export async function findStudentsByIds(ids: string[]) {
  return prisma.student.findMany({
    where: { id: { in: ids } },
    select: { id: true, rollNo: true, name: true, email: true }
  });
}

export async function findStudentById(id: string) {
  return prisma.student.findUnique({
    where: { id },
    select: { id: true, rollNo: true, name: true, email: true }
  });
}

// Portal event cascade delete & form fields
export async function countEventDependents(id: string) {
  const rows = await prisma.$queryRaw<Array<{
    registrations: number;
    submissions: number;
    formFields: number;
    teams: number;
    votes: number;
    emailLogs: number;
  }>>`
    SELECT
      (SELECT COUNT(*)::int FROM "EventRegistration" WHERE "eventId" = ${id}) AS "registrations",
      (SELECT COUNT(*)::int FROM "Submission" WHERE "eventId" = ${id}) AS "submissions",
      (SELECT COUNT(*)::int FROM "RegistrationFormField" WHERE "eventId" = ${id}) AS "formFields",
      (SELECT COUNT(*)::int FROM "Team" WHERE "eventId" = ${id}) AS "teams",
      (SELECT COUNT(*)::int FROM "Vote" v INNER JOIN "VotingCampaign" c ON c."id" = v."campaignId" WHERE c."eventId" = ${id}) AS "votes",
      (SELECT COUNT(*)::int FROM "EmailLog" WHERE "eventId" = ${id}) AS "emailLogs"
  `;
  return rows[0] ?? {
    registrations: 0,
    submissions: 0,
    formFields: 0,
    teams: 0,
    votes: 0,
    emailLogs: 0,
  };
}

export async function deleteEventWithCascade(
  id: string,
  deps: {
    registrations: number;
    formFields: number;
    teams: number;
    votes: number;
    submissions: number;
    emailLogs: number;
  }
) {
  return prisma.$transaction(async (tx) => {
    if ((tx as any).notification?.deleteMany) {
      await (tx as any).notification.deleteMany({
        where: {
          OR: [
            { id: { startsWith: `notif_event_${id}_` } },
            { actionUrl: { contains: `/events/${id}` } },
          ],
        },
      });
    }
    if (deps.registrations > 0 || deps.formFields > 0) {
      await tx.registrationAnswer.deleteMany({
        where: { OR: [{ registration: { eventId: id } }, { field: { eventId: id } }] },
      });
    }
    if (deps.teams > 0) {
      if ((tx as any).project?.updateMany) {
        await (tx as any).project.updateMany({
          where: { team: { eventId: id } },
          data: { teamId: null },
        });
      }
      await tx.teamMember.deleteMany({ where: { team: { eventId: id } } });
      await tx.teamInvitation.deleteMany({ where: { team: { eventId: id } } });
    }
    const emptyCampaignCount =
      deps.votes === 0 && typeof (tx as any).votingCampaign?.count === 'function'
        ? await (tx as any).votingCampaign.count({ where: { eventId: id } })
        : 0;
    if (deps.votes > 0 || emptyCampaignCount > 0) {
      await tx.vote.deleteMany({ where: { campaign: { eventId: id } } });
      await tx.votingCandidate.deleteMany({ where: { campaign: { eventId: id } } });
      await tx.votingCampaign.deleteMany({ where: { eventId: id } });
    }
    if (deps.registrations > 0) {
      await tx.eventRegistration.deleteMany({ where: { eventId: id } });
    }
    if (deps.formFields > 0) {
      await tx.registrationFormField.deleteMany({ where: { eventId: id } });
    }
    if (deps.teams > 0) {
      await tx.team.deleteMany({ where: { eventId: id } });
    }
    if (deps.submissions > 0) {
      await tx.submission.deleteMany({ where: { eventId: id } });
    }
    if (deps.emailLogs > 0) {
      await tx.emailLog.deleteMany({ where: { eventId: id } });
    }
    return tx.event.delete({ where: { id } });
  }, { maxWait: 2000, timeout: 5000 });
}

export async function findPortalEventRegistrations(
  eventId: string,
  pagination?: { skip?: number; take?: number },
) {
  return prisma.eventRegistration.findMany({
    where: { eventId },
    ...(pagination?.skip !== undefined ? { skip: pagination.skip } : {}),
    ...(pagination?.take !== undefined ? { take: pagination.take } : {}),
    include: {
      student: {
        select: {
          id: true,
          rollNo: true,
          name: true,
          email: true,
          year: true,
          semester: true,
          branch: true,
          section: true,
          status: true,
          graduatedAt: true,
        },
      },
      event: {
        select: {
          id: true,
          name: true,
          slug: true,
          year: true,
          status: true,
          type: true,
        },
      },
      team: {
        select: {
          id: true,
          name: true,
          status: true,
          leaderId: true,
          minMembers: true,
          maxMembers: true,
          members: {
            select: {
              id: true,
              studentId: true,
              joinedAt: true,
              student: {
                select: {
                  id: true,
                  rollNo: true,
                  name: true,
                  email: true,
                  year: true,
                  section: true,
                  status: true,
                  graduatedAt: true,
                },
              },
            },
          },
        },
      },
      answers: {
        select: {
          id: true,
          fieldId: true,
          value: true,
          field: {
            select: {
              id: true,
              label: true,
              fieldType: true,
              isRequired: true,
              displayOrder: true,
            },
          },
        },
      },
    },
    orderBy: { registeredAt: 'desc' },
  });
}

export async function countPortalEventRegistrations(eventId: string) {
  return prisma.eventRegistration.count({ where: { eventId } });
}

export async function createFormField(data: Prisma.RegistrationFormFieldUncheckedCreateInput) {
  return prisma.registrationFormField.create({ data });
}

export async function updateFormField(id: string, data: Prisma.RegistrationFormFieldUpdateInput) {
  return prisma.registrationFormField.update({
    where: { id },
    data,
  });
}

export async function deleteFormField(id: string) {
  return prisma.registrationFormField.delete({ where: { id } });
}
