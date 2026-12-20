import { drive_v3 } from '@googleapis/drive';
import { OAuth2Client, GoogleAuth } from 'google-auth-library';

export interface UploadedFileData {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

export interface StudentFolderMeta {
  eventName?: string;
  eventYear: number;
  year: number;
  section: string;
  branch: string;
  rollNo: string;
  name: string;
}

export interface DriveUploadResult {
  photo1DriveId?: string;
  photo2DriveId?: string;
  photo3DriveId?: string;
  videoDriveId?: string;
  audioDriveId?: string;
  driveFolderPath: string;
}

export interface DriveFolderSummary {
  id: string;
  name: string;
}

export interface DriveFolderVideoItem {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number | null;
  durationSec: number | null;
  thumbnailLink: string | null;
  modifiedTime: string | null;
}

export interface DriveFolderVideoListResult {
  files: DriveFolderVideoItem[];
  nextPageToken: string | null;
}

export interface DriveFileMetadata {
  id: string;
  mimeType: string;
  sizeBytes: number;
  name?: string;
  durationSec?: number | null;
}

export interface VerifyUploadedVideoOptions {
  expectedFolderId?: string;
  maxBytes?: number;
  setViewerPermission?: boolean;
}

export interface VerifyUploadedVideoResult {
  valid: boolean;
  error?: string;
  fileMeta?: {
    id: string;
    name: string;
    size: number;
    sizeBytes: number;
    mimeType: string;
    durationSec: number | null;
  };
}

export interface DriveContext {
  drive: drive_v3.Drive | null;
  isMock: boolean;
  mockBaseDir: string;
  oauthClient: OAuth2Client | null;
  serviceAccountAuth: GoogleAuth | null;
  viewerPermissionCache: Set<string>;
  anyoneReadableCache: Map<string, number>;
  negativePermissionCache: Map<string, number>;
  folderMemoryCache: Map<string, string>;
  fileMetadataCache: Map<string, { mimeType: string; size?: number; name?: string; cachedAt: number }>;
  directLinkProbeCache: Map<string, number>;
}
