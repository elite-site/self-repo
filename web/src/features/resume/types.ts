export interface ResumeData {
  id: string;
  status: string;
  filename?: string;
  fileUrl?: string;
  viewUrl?: string;
  previewUrl?: string | null;
  driveFileId?: string | null;
  submittedAt?: string;
  createdAt?: string;
  updatedAt?: string;
  reviewStatus?: string;
  reviewNotes?: string;
}

export type ResumeAchievementType =
  | 'certification'
  | 'competition'
  | 'leadership'
  | 'event'
  | 'coursework';

export type ResumeTemplateId =
  | 'ats-1'
  | 'apex-1'
  | 'lcv-classic'
  | 'lcv-modern'
  | 'lcv-minimal'
  | 'lcv-rows'
  | 'lcv-two-col'
  | 'lcv-sidebar'
  | 'lcv-sidebar-left';
export type ResumeSectionOrder = 'fresher' | 'experienced';

export interface ResumeAchievementItem {
  title: string;
  type: ResumeAchievementType;
  organization: string;
  date: string;
  detail: string;
  sourceKey?: string;
  included?: boolean;
}

export interface ResumeFormData {
  personal: {
    fullName: string;
    rollNumber: string;
    collegeEmail: string;
    phone: string;
    city: string;
    linkedin: string;
    github: string;
    portfolioUrl: string;
    leetcode?: string;
    codechef?: string;
    hackerrank?: string;
    codeforces?: string;
    includePhoto?: boolean;
    photoUrl?: string;
  };
  summary: { careerObjective: string };
  education: {
    degree: string;
    specialization: string;
    college: string;
    startYear: string;
    endYear: string;
    cgpas: Array<{ value: string; max: string }>;
    currentSemester: string;
  };
  skills: {
    languages: string[];
    web: string[];
    databases: string[];
    tools: string[];
    ai: string[];
    other: string[];
  };
  projects: Array<{
    title: string;
    techStack: string[];
    bullets: string[];
    link: string;
    startDate: string;
    endDate: string;
    included?: boolean;
  }>;
  experience: Array<{
    role: string;
    company: string;
    dates: string;
    bullets: string[];
    included?: boolean;
  }>;
  achievements: ResumeAchievementItem[];
  template: string;
  sectionOrder?: ResumeSectionOrder;
}

export interface PrefillAchievementItem extends ResumeAchievementItem {
  sourceStatus?: string;
}

export interface ResumePrefillDTO {
  personal: Partial<ResumeFormData['personal']>;
  summary: { careerObjective: string };
  education: Partial<ResumeFormData['education']>;
  skills: ResumeFormData['skills'];
  projects: ResumeFormData['projects'];
  achievements: PrefillAchievementItem[];
  sourcesMeta: {
    achievementsCount: number;
    certificatesCount: number;
    projectsCount: number;
    skillsCount: number;
    linksCount: number;
  };
}

export type ResumeSyncScope =
  | 'personal'
  | 'summary'
  | 'education'
  | 'skills'
  | 'projects'
  | 'achievements';
