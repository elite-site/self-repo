import fs from 'fs';
import path from 'path';
import https from 'https';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { logger } from '../../../utils/logger';
import { withDriveRetry } from './retry';
import { DriveContext } from './types';

export interface ResumableUploadSessionOptions {
  clientOrigin?: string;
  replaceExisting?: boolean;
}

export interface StreamUploadMockMeta {
  relativePath?: string;
  folderId?: string;
  fileName: string;
}

export async function createResumableUploadSession(
  ctx: DriveContext,
  fileName: string,
  mimeType: string,
  fileSize: number,
  parentFolderId: string,
  clientOriginOrOptions?: string | ResumableUploadSessionOptions,
): Promise<string | null> {
  if (ctx.isMock || !ctx.drive) return null;

  const clientOrigin =
    typeof clientOriginOrOptions === 'string'
      ? clientOriginOrOptions
      : clientOriginOrOptions?.clientOrigin;
  // Preserve student overwrite semantics by default for legacy string calls;
  // object callers (e.g. course lecture uploads) opt in explicitly.
  const replaceExisting =
    typeof clientOriginOrOptions === 'object' && clientOriginOrOptions !== null
      ? Boolean(clientOriginOrOptions.replaceExisting)
      : true;

  let accessToken: string;
  try {
    if (ctx.oauthClient) {
      const result = await ctx.oauthClient.getAccessToken();
      if (!result.token) throw new Error('OAuth2 returned empty token');
      accessToken = result.token;
    } else if (ctx.serviceAccountAuth) {
      const token = await ctx.serviceAccountAuth.getAccessToken();
      if (!token) throw new Error('Service account returned empty token');
      accessToken = token as string;
    } else {
      return null;
    }
  } catch (err) {
    console.warn('[Drive] Could not obtain access token for resumable upload session:', err);
    return null;
  }

  if (ctx.drive && replaceExisting && parentFolderId) {
    try {
      const existing = await withDriveRetry(
        () =>
          ctx.drive!.files.list({
            q: `'${parentFolderId.replace(/'/g, "\\'")}' in parents and name = '${fileName.replace(/'/g, "\\'")}' and trashed = false`,
            fields: 'files(id, name)',
            supportsAllDrives: true,
            includeItemsFromAllDrives: true,
            pageSize: 10,
          }),
        { label: 'files.list.resumableCleanup' },
      );
      if (existing.data.files && existing.data.files.length > 0) {
        for (const f of existing.data.files) {
          if (f.id) {
            await withDriveRetry(
              () => ctx.drive!.files.delete({ fileId: f.id!, supportsAllDrives: true }),
              { label: 'files.delete.resumableCleanup' },
            ).catch((err) => {
              logger.warn('[Drive] Failed to delete a partial upload', { err: String(err) });
            });
          }
        }
      }
    } catch (err) {
      console.warn('[Drive] Error cleaning up old file before resumable upload:', err);
    }
  }

  const initUrl =
    `https://www.googleapis.com/upload/drive/v3/files` +
    `?uploadType=resumable&supportsAllDrives=true&fields=id,name,mimeType`;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json; charset=UTF-8',
    'X-Upload-Content-Type': mimeType,
    'X-Upload-Content-Length': String(fileSize),
  };
  if (clientOrigin) {
    headers['Origin'] = clientOrigin;
  }

  const resp = await withDriveRetry(
    async () => {
      const r = await fetch(initUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: fileName,
          ...(parentFolderId ? { parents: [parentFolderId] } : {}),
          copyRequiresWriterPermission: false,
        }),
      });
      if (!r.ok && [429, 500, 502, 503].includes(r.status)) {
        const body = await r.text().catch(() => '');
        const err = new Error(
          `[Drive] Resumable session init failed (${r.status}): ${body.slice(0, 200)}`,
        ) as Error & { status?: number };
        err.status = r.status;
        throw err;
      }
      return r;
    },
    { label: 'resumable.init' },
  );

  if (!resp.ok) {
    const body = await resp.text().catch(() => '');
    throw new Error(
      `[Drive] Resumable session init failed (${resp.status}): ${body.slice(0, 200)}`,
    );
  }

  const sessionUrl = resp.headers.get('location');
  if (!sessionUrl) {
    throw new Error('[Drive] No Location header returned from resumable upload init');
  }

  return sessionUrl;
}

export async function streamUploadToDrive(
  ctx: DriveContext,
  sessionUrl: string | null,
  contentType: string,
  contentLength: number,
  inputStream: Readable,
  setViewerPermission?: (id: string) => Promise<boolean>,
  mockMeta?: StreamUploadMockMeta,
): Promise<string> {
  if (!sessionUrl || ctx.isMock) {
    const fallbackFolder = mockMeta?.folderId
      ? path.join('Courses', mockMeta.folderId.replace(/[^a-zA-Z0-9._-]/g, '_'))
      : 'stream-uploads';
    const relPath = mockMeta?.relativePath ?? fallbackFolder;
    const fileName = mockMeta?.fileName ?? `video_${Date.now()}.mp4`;
    const dirPath = path.join(ctx.mockBaseDir, relPath);
    fs.mkdirSync(dirPath, { recursive: true });
    const filePath = path.join(dirPath, fileName);

    let byteCount = 0;
    const writeStream = fs.createWriteStream(filePath);
    inputStream.on('data', (chunk: Buffer | string) => {
      byteCount += Buffer.isBuffer(chunk) ? chunk.length : Buffer.byteLength(chunk);
    });
    await pipeline(inputStream, writeStream);

    const mockId = `mock_${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${fileName}`;
    const metaObj = {
      id: mockId,
      name: fileName,
      fileName,
      mimetype: contentType,
      mimeType: contentType,
      size: byteCount,
    };

    fs.writeFileSync(`${filePath}.meta.json`, JSON.stringify(metaObj));
    fs.writeFileSync(path.join(dirPath, `${mockId}.meta.json`), JSON.stringify(metaObj));
    return mockId;
  }

  const driveUrl = new URL(sessionUrl);
  return new Promise<string>((resolve, reject) => {
    let settled = false;
    const settleReject = (err: Error) => {
      if (settled) return;
      settled = true;
      reject(err);
    };
    const settleResolve = (fileId: string) => {
      if (settled) return;
      settled = true;
      resolve(fileId);
    };

    const driveReq = https.request(
      {
        hostname: driveUrl.hostname,
        port: 443,
        path: driveUrl.pathname + driveUrl.search,
        method: 'PUT',
        headers: {
          'Content-Type': contentType,
          'Content-Length': contentLength,
        },
      },
      (driveRes) => {
        let body = '';
        driveRes.on('data', (chunk) => { body += String(chunk); });
        driveRes.on('end', () => {
          const status = driveRes.statusCode ?? 0;
          if (status < 200 || status >= 300) {
            return settleReject(
              new Error(`[Drive] Session PUT failed (HTTP ${status}): ${body.slice(0, 300)}`),
            );
          }
          try {
            const parsed = JSON.parse(body) as { id?: string };
            if (!parsed.id) return settleReject(new Error('[Drive] Response JSON has no id field'));
            const fileId = parsed.id;
            if (setViewerPermission) {
              setViewerPermission(fileId).catch((err) => {
                logger.warn('[Drive] Failed to grant viewer permission', { err: String(err) });
              });
            }
            settleResolve(fileId);
          } catch {
            settleReject(new Error(`[Drive] Could not parse response: ${body.slice(0, 100)}`));
          }
        });
      },
    );

    driveReq.setTimeout(180_000, () => {
      const err = new Error('[Drive] Upload timed out after 180s of inactivity');
      driveReq.destroy(err);
      if (!inputStream.destroyed) {
        inputStream.destroy(err);
      }
      settleReject(new Error('Upload timed out: Google Drive connection inactive'));
    });

    driveReq.on('error', (err) => {
      if (!inputStream.destroyed) {
        inputStream.destroy(err);
      }
      settleReject(new Error(`[Drive] Pipe error: ${err.message}`));
    });

    inputStream.pipe(driveReq);
    inputStream.on('error', (err) => {
      driveReq.destroy(err);
      settleReject(err instanceof Error ? err : new Error(String(err)));
    });
    inputStream.on('close', () => {
      if (!(inputStream as any).complete && !(inputStream as any).readableEnded) {
        const err = new Error('Client aborted upload stream');
        driveReq.destroy(err);
        settleReject(new Error('Upload interrupted: connection closed'));
      }
    });
  });
}
