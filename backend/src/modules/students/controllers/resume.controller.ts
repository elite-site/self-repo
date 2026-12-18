import { NextFunction, Request, Response } from 'express';
import {
  listStudentResumes,
  uploadStudentResume,
  withdrawStudentResume,
  getResumeMediaForOwner,
} from '../services/resume.service';
import { validateResumeFile } from '../schemas/resume.schema';
import { streamSafeDriveMedia } from '../../public/mediaStream.helper';

export async function getResumes(req: Request, res: Response): Promise<void> {
  const studentId = req.studentId ?? req.student?.studentId;
  const resumes = await listStudentResumes(studentId);

  res.set('Cache-Control', 'private, max-age=30, must-revalidate');
  res.json(resumes);
}

export async function postResume(req: Request, res: Response): Promise<void> {
  const studentId = req.studentId ?? req.student?.studentId;
  const rawFile = req.file || (req.files as any)?.resume?.[0] || (req.files as any)?.file?.[0];
  const resumeFile = validateResumeFile(rawFile);

  const result = await uploadStudentResume(studentId, resumeFile);
  res.status(201).json(result);
}

export async function deleteResume(req: Request, res: Response): Promise<void> {
  const studentId = req.student!.studentId;
  await withdrawStudentResume(studentId);
  res.json({ success: true, message: 'Your resume has been deleted.' });
}

export async function getResumeMedia(req: Request, res: Response, next: NextFunction): Promise<void> {
  const studentId = req.studentId ?? req.student?.studentId;
  const { driveFileId, id } = await getResumeMediaForOwner(studentId);
  await streamSafeDriveMedia(req, res, next, {
    driveFileId,
    downloadBaseName: `resume-${id}`,
    cacheControl: 'private, no-store',
  });
}
