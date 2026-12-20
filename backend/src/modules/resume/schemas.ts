import { z } from 'zod';
import {
  MIN_SKILLS,
  RESUME_SECTION_ORDERS,
  RESUME_TEMPLATES,
  type ResumeStep,
} from './types';

// Reusable field validators (kept in one place so the form and the API agree).
const urlOrEmpty = z
  .string()
  .trim()
  .min(0)
  .refine(
    (v) => !v || /^https?:\/\/.+/.test(v),
    'Must be a valid http/https URL',
  );

// --- Step 1: Personal -------------------------------------------------------
export const personalSchema = z.object({
  fullName: z.string().trim().min(1, 'Full name is required.'),
  rollNumber: z.string().trim().min(1, 'Roll number is required.'),
  collegeEmail: z.string().trim().email('Enter a valid college email.'),
  phone: z.string().trim().min(1, 'Phone is required.'),
  city: z.string().trim().min(1, 'City is required.'),
  linkedin: urlOrEmpty,
  github: urlOrEmpty,
  portfolioUrl: urlOrEmpty,
  leetcode: urlOrEmpty.optional(),
  codechef: urlOrEmpty.optional(),
  hackerrank: urlOrEmpty.optional(),
  codeforces: urlOrEmpty.optional(),
  includePhoto: z.boolean().optional(),
  photoUrl: urlOrEmpty.optional(),
});

// --- Step 2: Summary --------------------------------------------------------
export const summarySchema = z.object({
  careerObjective: z
    .string()
    .trim()
    .min(0)
    .max(500, 'Career objective must be under 500 characters.'),
});

// --- Step 3: Education ------------------------------------------------------
const cgpaSchema = z.object({
  value: z.string().trim().min(1, 'CGPA is required.'),
  max: z.string().trim().min(1, 'Max CGPA is required.'),
});

export const educationSchema = z.object({
  degree: z.string().trim().min(1, 'Degree is required.'),
  specialization: z.string().trim().min(1, 'Specialization is required.'),
  college: z.string().trim().min(1, 'College is required.'),
  startYear: z
    .string()
    .trim()
    .min(1, 'Start year is required.')
    .refine((v) => /^\d{4}$/.test(v), 'Enter a valid year.'),
  endYear: z
    .string()
    .trim()
    .min(1, 'End year is required.')
    .refine((v) => /^\d{4}$/.test(v), 'Enter a valid year.'),
  cgpas: z.array(cgpaSchema).min(1, 'At least one semester CGPA is required.'),
  currentSemester: z
    .string()
    .trim()
    .min(1, 'Current semester is required.')
    .refine((v) => /^\d+$/.test(v), 'Enter a valid semester.'),
});

// --- Step 4: Skills ---------------------------------------------------------
const skillGroupSchema = z.array(z.string().trim().min(1)).default([]);

export const skillsSchema = z.object({
  languages: skillGroupSchema,
  web: skillGroupSchema,
  databases: skillGroupSchema,
  tools: skillGroupSchema,
  ai: skillGroupSchema,
  other: skillGroupSchema,
});

// --- Step 5: Projects -------------------------------------------------------
export const projectSchema = z.object({
  title: z.string().trim().min(1, 'Project title is required.'),
  techStack: z.array(z.string().trim().min(1)).default([]),
  bullets: z
    .array(z.string().trim().min(1, 'Bullet cannot be empty.'))
    .min(1, 'Add at least one bullet.')
    .max(3, 'Up to 3 bullets allowed.'),
  link: urlOrEmpty,
  startDate: z.string().trim().min(1, 'Start date is required.'),
  endDate: z.string().trim().min(1, 'End date is required.'),
  included: z.boolean().optional(),
});

// --- Step 6: Experience -----------------------------------------------------
export const experienceSchema = z.object({
  role: z.string().trim().min(1, 'Role is required.'),
  company: z.string().trim().min(1, 'Company is required.'),
  dates: z.string().trim().min(1, 'Dates are required.'),
  bullets: z
    .array(z.string().trim().min(1, 'Bullet cannot be empty.'))
    .max(3, 'Up to 3 bullets allowed.')
    .default([]),
  included: z.boolean().optional(),
});

// --- Step 7: Achievements ---------------------------------------------------
export const achievementSchema = z.object({
  title: z.string().trim().min(1, 'Title is required.'),
  type: z.enum([
    'certification',
    'competition',
    'leadership',
    'event',
    'coursework',
  ]),
  organization: z.string().trim().min(1, 'Organization is required.'),
  date: z.string().trim().min(1, 'Date is required.'),
  detail: z.string().trim().min(0),
  sourceKey: z.string().trim().optional(),
  included: z.boolean().optional(),
});

// Safety caps to prevent oversized payloads / LaTeX DoS while allowing a rich master bank.
export const MAX_PROJECTS = 50;
export const MAX_EXPERIENCE = 30;
export const MAX_ACHIEVEMENTS = 100;

// --- Complete resume payload (validated at job creation) --------------------
export const resumePayloadSchema = z.object({
  personal: personalSchema,
  summary: summarySchema,
  education: educationSchema,
  skills: skillsSchema,
  projects: z.array(projectSchema).max(MAX_PROJECTS, `Up to ${MAX_PROJECTS} projects allowed.`).default([]),
  experience: z.array(experienceSchema).max(MAX_EXPERIENCE, `Up to ${MAX_EXPERIENCE} experience items allowed.`).default([]),
  achievements: z.array(achievementSchema).max(MAX_ACHIEVEMENTS, `Up to ${MAX_ACHIEVEMENTS} achievements allowed.`).default([]),
  template: z.enum(RESUME_TEMPLATES).default('ats-1'),
  sectionOrder: z.enum(RESUME_SECTION_ORDERS).optional(),
});

export type ResumePayload = z.infer<typeof resumePayloadSchema>;
export type PersonalInput = z.infer<typeof personalSchema>;
export type EducationInput = z.infer<typeof educationSchema>;
export type SkillsInput = z.infer<typeof skillsSchema>;
export type ProjectInput = z.infer<typeof projectSchema>;
export type ExperienceInput = z.infer<typeof experienceSchema>;
export type AchievementInput = z.infer<typeof achievementSchema>;

/**
 * Validate a single draft step. Returns { ok, data, details }.
 * `details` carries all field-level errors at once (ERR-8).
 */
export function validateDraftStep(step: unknown, data: unknown) {
  const stepParsed = z
    .number()
    .int()
    .min(1)
    .max(8)
    .safeParse(step);
  if (!stepParsed.success) {
    return {
      ok: false,
      details: [{ field: 'step', message: 'Step must be an integer between 1 and 8.' }],
    };
  }

  let schema: z.ZodTypeAny;
  switch (stepParsed.data as ResumeStep) {
    case 1: schema = personalSchema; break;
    case 2: schema = summarySchema; break;
    case 3: schema = educationSchema; break;
    case 4: schema = skillsSchema; break;
    case 5: schema = z.object({ projects: z.array(projectSchema).max(MAX_PROJECTS, `Up to ${MAX_PROJECTS} projects allowed.`) }); break;
    case 6: schema = z.array(experienceSchema).max(MAX_EXPERIENCE, `Up to ${MAX_EXPERIENCE} experience items allowed.`); break;
    case 7: schema = z.array(achievementSchema).max(MAX_ACHIEVEMENTS, `Up to ${MAX_ACHIEVEMENTS} achievements allowed.`); break;
    case 8: schema = z.object({
      template: z.enum(RESUME_TEMPLATES),
      sectionOrder: z.enum(RESUME_SECTION_ORDERS).optional(),
    }); break;
    default: schema = z.any(); break;
  }

  const result = schema.safeParse(data);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: (issue.path as (string | number)[]).join('.') || 'root',
      message: issue.message,
    }));
    return { ok: false, details };
  }
  return { ok: true, data: result.data };
}

/**
 * Validate the complete resume payload before queueing a build job.
 */
export function validateResumePayload(body: unknown) {
  const result = resumePayloadSchema.safeParse(body);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: (issue.path as (string | number)[]).join('.') || 'root',
      message: issue.message,
    }));
    return { ok: false, details };
  }
  // Business rule: at least one included body item beyond education (project/experience/achievement).
  const payload = result.data as ResumePayload;
  const includedProjects = payload.projects.filter((p) => p.included !== false);
  const includedExperience = payload.experience.filter((e) => e.included !== false);
  const includedAchievements = payload.achievements.filter((a) => a.included !== false);
  const hasBody =
    includedProjects.length > 0 ||
    includedExperience.length > 0 ||
    includedAchievements.length > 0;
  if (!hasBody) {
    return {
      ok: false,
      details: [
        {
          field: 'projects',
          message: 'Include at least one project, experience, or achievement.',
        },
      ],
    };
  }
  // Minimum grouped skills (count across all groups).
  const skillCount =
    payload.skills.languages.length +
    payload.skills.web.length +
    payload.skills.databases.length +
    payload.skills.tools.length +
    payload.skills.ai.length +
    payload.skills.other.length;
  if (skillCount < MIN_SKILLS) {
    return {
      ok: false,
      details: [
        {
          field: 'skills',
          message: `Add at least ${MIN_SKILLS} skills in total.`,
        },
      ],
    };
  }
  return { ok: true, data: payload };
}
