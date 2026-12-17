import React, { useEffect, useRef, useState } from 'react';
import { Users, Github } from 'lucide-react';
import { Modal } from '@/shared/ui/Modal';
import { GithubRepoItem, Project } from '@/shared/types';
import { Team } from '@/features/teams/types';

interface ProjectFormModalProps {
  isOpen: boolean;
  editingProject: Project | null;
  teams: Team[];
  githubRepos?: GithubRepoItem[];
  defaultTeamId?: string;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (payload: {
    title: string;
    description: string;
    technologies: string[];
    githubUrl: string;
    videoUrl: string;
    teamId: string | null;
    githubRepoId?: string | null;
  }) => void;
}

export const ProjectFormModal: React.FC<ProjectFormModalProps> = ({
  isOpen,
  editingProject,
  teams,
  githubRepos = [],
  defaultTeamId = '',
  submitting,
  error,
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [techInput, setTechInput] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [teamId, setTeamId] = useState('');
  const [githubRepoId, setGithubRepoId] = useState('');
  const titleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingProject) {
      setTitle(editingProject.title || '');
      setDescription(editingProject.description || '');
      setTechInput((editingProject.techStack || editingProject.technologies || []).join(', '));
      setGithubUrl(editingProject.githubUrl || '');
      setVideoUrl(editingProject.videoUrl || editingProject.driveVideoUrl || '');
      setTeamId(editingProject.teamId || editingProject.team?.id || '');
      setGithubRepoId(editingProject.githubRepoId || '');
    } else {
      setTitle('');
      setDescription('');
      setTechInput('');
      setGithubUrl('');
      setVideoUrl('');
      setTeamId(defaultTeamId || '');
      setGithubRepoId('');
    }
  }, [isOpen, editingProject, defaultTeamId]);

  if (!isOpen) return null;

  const handleSelectRepo = (repoId: string) => {
    setGithubRepoId(repoId);
    const repo = githubRepos.find((r) => r.id === repoId);
    if (!repo) return;
    if (!title.trim()) setTitle(repo.name);
    if (!description.trim() && repo.description) setDescription(repo.description);
    if (!githubUrl.trim() && repo.htmlUrl) setGithubUrl(repo.htmlUrl);
    if (!techInput.trim()) {
      const merged = [repo.primaryLanguage, ...(repo.topics || [])].filter(Boolean) as string[];
      if (merged.length > 0) setTechInput(Array.from(new Set(merged)).slice(0, 6).join(', '));
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const technologies = techInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 12);

    onSubmit({
      title: title.trim(),
      description: description.trim(),
      technologies,
      githubUrl: githubUrl.trim(),
      videoUrl: videoUrl.trim(),
      teamId: teamId || null,
      ...(!editingProject && githubRepoId ? { githubRepoId } : {}),
    });
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title={editingProject ? 'Edit Project' : 'Add Project'}
      size="md"
      disableClose={submitting}
      initialFocusRef={titleInputRef}
    >
      <form onSubmit={handleFormSubmit} className="space-y-4">
        {error && (
          <div className="p-3 bg-status-bg-rejected border border-edge-strong rounded-lg text-body-sm text-status-rejected" role="alert">
            {error}
          </div>
        )}

          {!editingProject && githubRepos.length > 0 && (
            <div>
              <label htmlFor="project-github-import" className="label flex items-center gap-1.5">
                <Github className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Import from GitHub repository (optional)</span>
              </label>
              <select
                id="project-github-import"
                value={githubRepoId}
                onChange={(e) => handleSelectRepo(e.target.value)}
                className="select"
              >
                <option value="">Manual entry</option>
                {githubRepos.map((repo) => (
                  <option key={repo.id} value={repo.id}>
                    {repo.name} {repo.primaryLanguage ? `(${repo.primaryLanguage})` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="project-title" className="label">Project Title *</label>
            <input
              ref={titleInputRef}
              id="project-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Smart Campus Attendance System"
              className="input min-h-[44px]"
            />
          </div>

          <div>
            <label htmlFor="project-team" className="label flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Link to Team (optional)</span>
            </label>
            <select
              id="project-team"
              value={teamId}
              onChange={(e) => setTeamId(e.target.value)}
              className="select"
            >
              <option value="">Individual Project (No Team)</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.members?.length ?? 1} members{t.event?.name ? ` · ${t.event.name}` : ' · Standalone'})
                </option>
              ))}
            </select>
            <p className="hint">
              Linked projects appear on every team member's portfolio and public profile once approved.
            </p>
          </div>

          <div>
            <label htmlFor="project-description" className="label">Description</label>
            <textarea
              id="project-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what you built, architecture, and impact…"
              className="textarea resize-none"
            />
          </div>

          <div>
            <label htmlFor="project-tech" className="label">Tech Stack (comma-separated)</label>
            <input
              id="project-tech"
              type="text"
              value={techInput}
              onChange={(e) => setTechInput(e.target.value)}
              placeholder="React, TypeScript, Node.js, PostgreSQL"
              className="input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="project-github-url" className="label">GitHub / Source URL</label>
              <input
                id="project-github-url"
                type="url"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/..."
                className="input"
              />
            </div>
            <div>
              <label htmlFor="project-video-url" className="label">Demo / Video URL</label>
              <input
                id="project-video-url"
                type="url"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://..."
                className="input"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-edge">
            <button type="button" onClick={onClose} disabled={submitting} className="btn btn-ghost min-h-[44px]">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !title.trim()}
              className="btn btn-primary min-h-[44px]"
            >
              {submitting ? 'Saving…' : editingProject ? 'Save changes' : 'Create project'}
            </button>
          </div>
        </form>
    </Modal>
  );
};
