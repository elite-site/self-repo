import { NextFunction, Request, Response } from 'express';
import {
  getStudentProfile,
  updateStudentProfile,
} from '../services/profile.service';
import {
  uploadProfilePhoto,
  deleteProfilePhoto,
  getProfilePhotoMediaForOwner,
} from '../services/profilePhoto.service';
import { streamSafeDriveMedia } from '../../public/mediaStream.helper';
import {
  getActiveSkills,
  updateStudentSkills,
  createStudentChangeRequest,
  getStudentChangeRequests,
} from '../services/profileSkills.service';
import {
  validateProfileUpdate,
  validatePhotoUpload,
  validateSkillsPayload,
  validateChangeRequestPayload,
} from '../schemas/profile.schema';

export async function getProfile(req: Request, res: Response): Promise<void> {
  const studentId = req.studentId ?? req.student?.studentId;
  const rollNo = req.student?.rollNo;

  const data = await getStudentProfile(studentId, rollNo);
  res.setHeader('Cache-Control', 'private, max-age=30, must-revalidate');
  res.json(data);
}

export async function updateProfile(req: Request, res: Response): Promise<void> {
  const studentId = req.studentId ?? req.student?.studentId;
  const input = validateProfileUpdate(req.body);
  const profile = await updateStudentProfile(studentId, input);
  res.json(profile);
}

export async function uploadPhoto(req: Request, res: Response): Promise<void> {
  const studentId = req.studentId ?? req.student?.studentId;
  const { file, photoOffsetX, photoOffsetY, photoZoom } = validatePhotoUpload(req.file, req.body);
  const result = await uploadProfilePhoto(studentId, file, { photoOffsetX, photoOffsetY, photoZoom });
  res.json(result);
}

export async function deletePhoto(req: Request, res: Response): Promise<void> {
  const studentId = req.studentId ?? req.student?.studentId;
  const result = await deleteProfilePhoto(studentId);
  res.json(result);
}

export async function getSkills(_req: Request, res: Response): Promise<void> {
  const skills = await getActiveSkills();
  res.json(skills);
}

export async function updateSkills(req: Request, res: Response): Promise<void> {
  const studentId = req.studentId ?? req.student?.studentId;
  const { skillIds, skillNames } = validateSkillsPayload(req.body);
  const result = await updateStudentSkills(studentId, skillIds, skillNames);
  res.json(result);
}

export async function submitChangeRequest(req: Request, res: Response): Promise<void> {
  const studentId = req.studentId ?? req.student?.studentId;
  const input = validateChangeRequestPayload(req.body);
  const result = await createStudentChangeRequest(studentId, input);
  res.json(result);
}

export async function getChangeRequests(req: Request, res: Response): Promise<void> {
  const studentId = req.studentId ?? req.student?.studentId;
  const result = await getStudentChangeRequests(studentId);
  res.json(result);
}

export async function getPhotoMedia(req: Request, res: Response, next: NextFunction): Promise<void> {
  const studentId = req.studentId ?? req.student?.studentId;
  const driveFileId = await getProfilePhotoMediaForOwner(studentId);
  await streamSafeDriveMedia(req, res, next, {
    driveFileId,
    downloadBaseName: `photo-${studentId}`,
    cacheControl: 'private, no-store',
  });
}
