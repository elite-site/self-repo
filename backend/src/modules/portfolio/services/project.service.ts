import { AppError } from '../../../utils/appError';
import {
  findProjectsByStudent,
  countProjectsByStudent,
  findHighestDisplayOrderProject,
  createProjectRecord,
  findTeamMembershipForProject,
  findGithubRepoForStudent,
  findProjectByIdWithTeam,
  reorderStudentProjects,
  updateProjectById,
  deleteProjectById,
} from '../portfolio.repository';

export function mapProjectForStudent(p: any, viewerStudentId: string) {
  const isOwner = p.studentId === viewerStudentId;
  const isTeamLeader = Boolean(p.team && p.team.leaderId === viewerStudentId);
  return {
    ...p,
    techStack: p.technologies,
    videoUrl: p.driveVideoUrl,
    isOwner,
    canManage: isOwner || isTeamLeader,
  };
}

export async function listProjects(studentId: string) {
  try {
    const projects = await findProjectsByStudent(studentId);
    return projects.map((p) => mapProjectForStudent(p, studentId));
  } catch (err: any) {
    console.error(`[project.service:listProjects] Failed to list projects for studentId=${studentId}:`, err);
    throw err;
  }
}

async function assertTeamLinkAccess(teamId: string, studentId: string) {
  const team = await findTeamMembershipForProject(teamId, studentId);
  if (!team) {
    throw new AppError('NOT_FOUND', 'Team not found', 404, 'project.service:assertTeamLinkAccess');
  }
  if (team.status === 'REJECTED') {
    throw new AppError('TEAM_REJECTED', 'Rejected teams cannot be linked to projects.', 400, 'project.service:assertTeamLinkAccess');
  }
  const isMember = team.leaderId === studentId || team.members.length > 0;
  if (!isMember) {
    throw new AppError('FORBIDDEN', 'You must be a member of the team to link a project to it.', 403, 'project.service:assertTeamLinkAccess');
  }
}

export async function createProject(
  studentId: string,
  data: {
    title: string;
    description: string | null;
    technologies: string[];
    githubUrl: string | null;
    driveVideoUrl: string | null;
    teamId?: string | null;
    githubRepoId?: string | null;
  }
) {
  try {
    const [count, maxOrderProj] = await Promise.all([
      countProjectsByStudent(studentId),
      findHighestDisplayOrderProject(studentId),
    ]);

    if (count >= 5) {
      throw new AppError('LIMIT_EXCEEDED', 'Max 5 projects allowed.', 400, 'project.service:createProject');
    }

    if (data.teamId) {
      await assertTeamLinkAccess(data.teamId, studentId);
    }

    let source = 'MANUAL';
    let githubUrl = data.githubUrl;
    let technologies = data.technologies;
    let description = data.description;
    if (data.githubRepoId) {
      const repo = await findGithubRepoForStudent(data.githubRepoId, studentId);
      if (!repo) {
        throw new AppError('NOT_FOUND', 'GitHub repository not found.', 404, 'project.service:createProject');
      }
      source = 'GITHUB';
      githubUrl = githubUrl || repo.htmlUrl;
      description = description || repo.description || null;
      if (technologies.length === 0) {
        const merged = [repo.primaryLanguage, ...(repo.topics || [])].filter(Boolean) as string[];
        technologies = Array.from(new Set(merged)).slice(0, 8);
      }
    }

    const displayOrder = maxOrderProj ? maxOrderProj.displayOrder + 1 : 0;

    const project = await createProjectRecord({
      studentId,
      title: data.title,
      description,
      technologies,
      githubUrl,
      driveVideoUrl: data.driveVideoUrl,
      teamId: data.teamId ?? null,
      githubRepoId: data.githubRepoId ?? null,
      source,
      displayOrder,
      status: 'PENDING',
      isPublic: false,
    });

    return mapProjectForStudent(project, studentId);
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    console.error(`[project.service:createProject] Failed to create project for studentId=${studentId}:`, err);
    throw err;
  }
}

export async function reorderProjects(studentId: string, ids: string[]) {
  try {
    await reorderStudentProjects(studentId, ids);
    return { message: 'Reordered successfully' };
  } catch (err: any) {
    console.error(`[project.service:reorderProjects] Failed to reorder projects for studentId=${studentId}:`, err);
    throw err;
  }
}

export async function updateProject(studentId: string, id: string, updateData: any) {
  try {
    const existing = await findProjectByIdWithTeam(id);
    if (!existing) {
      throw new AppError('NOT_FOUND', 'Project not found', 404, 'project.service:updateProject');
    }
    const canManage = existing.studentId === studentId || existing.team?.leaderId === studentId;
    if (!canManage) {
      throw new AppError('FORBIDDEN', 'Only the project creator or team leader can edit this project.', 403, 'project.service:updateProject');
    }

    if (updateData.teamId !== undefined && updateData.teamId !== null) {
      await assertTeamLinkAccess(updateData.teamId, studentId);
    }

    const updated = await updateProjectById(id, updateData);
    return { message: 'Updated successfully', project: mapProjectForStudent(updated, studentId) };
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    console.error(`[project.service:updateProject] Failed to update project id=${id} for studentId=${studentId}:`, err);
    throw err;
  }
}

export async function deleteProject(studentId: string, id: string) {
  try {
    const existing = await findProjectByIdWithTeam(id);
    if (!existing) {
      throw new AppError('NOT_FOUND', 'Project not found', 404, 'project.service:deleteProject');
    }
    const canManage = existing.studentId === studentId || existing.team?.leaderId === studentId;
    if (!canManage) {
      throw new AppError('FORBIDDEN', 'Only the project creator or team leader can delete this project.', 403, 'project.service:deleteProject');
    }

    await deleteProjectById(id);
    return { message: 'Deleted successfully' };
  } catch (err: any) {
    if (err instanceof AppError) throw err;
    console.error(`[project.service:deleteProject] Failed to delete project id=${id} for studentId=${studentId}:`, err);
    throw err;
  }
}
