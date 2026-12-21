import React from 'react';
import {
  ExternalLink,
  Download,
  Film,
  FileText,
  Award,
  FolderGit2,
  Trophy,
  Users,
} from 'lucide-react';
import { UnifiedModerationItem } from '../../types';
import { DocumentOrImagePreview, VideoPreviewPlayer } from '../ModerationPreview';
import { MorphAccordion } from '@/shared/motion';
import { safeUrl } from '@/shared/utils/safeUrl';

interface ModerationItemPreviewProps {
  selectedItem: UnifiedModerationItem;
  driveWatchUrl: string | null;
}

export const ModerationItemPreview: React.FC<ModerationItemPreviewProps> = ({
  selectedItem,
  driveWatchUrl,
}) => {
  const safeDriveWatchUrl = safeUrl(driveWatchUrl, { allowRelative: true, allowMailto: false });
  const safeFileUrl = safeUrl(selectedItem.fileUrl, { allowRelative: true, allowMailto: false });
  const safeThumbnailUrl = safeUrl(selectedItem.thumbnailUrl, { allowRelative: true, allowMailto: false });
  const safeGithubUrl = safeUrl(selectedItem.githubUrl, { allowRelative: true, allowMailto: false });
  const safeDriveVideoUrl = safeUrl(selectedItem.driveVideoUrl, { allowRelative: true, allowMailto: false });
  const safeProofUrl = safeUrl(selectedItem.proofUrl, { allowRelative: true, allowMailto: false });
  const isSameOriginResumeApi = Boolean(
    safeFileUrl &&
      (safeFileUrl.startsWith('/api/') ||
        safeFileUrl.startsWith('/admin/api/') ||
        (typeof window !== 'undefined' &&
          (safeFileUrl.startsWith(`${window.location.origin}/api/`) ||
            safeFileUrl.startsWith(`${window.location.origin}/admin/api/`)))),
  );

  return (
    <div className="w-full flex flex-col justify-center items-center bg-surface-sunken rounded-xl p-4 min-h-[400px] border border-edge">
      {/* Media Action Strip */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-edge shrink-0">
        <span className="text-label-sm font-semibold text-ink-muted">
          {selectedItem.itemType === 'video'
            ? 'Video Player'
            : selectedItem.itemType === 'resume'
            ? 'Resume Document'
            : selectedItem.itemType === 'certificate'
            ? 'Certificate Document'
            : selectedItem.itemType === 'project'
            ? 'Project Dossier'
            : 'Achievement Proof'}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {safeDriveWatchUrl && (
            <a
              href={safeDriveWatchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-ghost text-label-sm min-h-[44px] py-1 px-2.5 inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5 text-brand" />
              <span>Open in Drive</span>
            </a>
          )}
          {safeFileUrl && (
            <a
              href={safeFileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-ghost text-label-sm min-h-[44px] py-1 px-2.5 inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5 text-brand" />
              <span>Open in new tab</span>
            </a>
          )}
          {safeFileUrl && (
            safeFileUrl.startsWith('/admin/api/') ||
            safeFileUrl.startsWith('/api/') ||
            (typeof window !== 'undefined' &&
              (safeFileUrl.startsWith(`${window.location.origin}/admin/api/`) ||
                safeFileUrl.startsWith(`${window.location.origin}/api/`)))
          ) && (
            <a
              href={`${safeFileUrl}${safeFileUrl.includes('?') ? '&' : '?'}download=1`}
              className="btn btn-ghost text-label-sm min-h-[44px] py-1 px-2.5 inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-brand" />
              <span>Download</span>
            </a>
          )}
        </div>
      </div>

      {/* Media Container: Conditional per Artifact Type */}
      <div className="w-full flex-1 flex flex-col items-center justify-center space-y-4">
        {/* 1. INTRO VIDEO */}
        {selectedItem.itemType === 'video' && (
          <div className="w-full flex flex-col items-center justify-center space-y-3">
            <VideoPreviewPlayer
              url={safeFileUrl}
              driveFileId={selectedItem.driveFileId}
              id={selectedItem.id}
              title={selectedItem.title}
            />
            <MorphAccordion
              title="Submission evidence & metadata"
              subtitle={`Submitted ${new Date(selectedItem.submittedAt).toLocaleString()}`}
              className="w-full"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
                <span>Submitted: {new Date(selectedItem.submittedAt).toLocaleString()}</span>
                {selectedItem.driveFileId && <span>File ID: {selectedItem.driveFileId}</span>}
              </div>
            </MorphAccordion>
          </div>
        )}

        {/* 2. RESUME */}
        {selectedItem.itemType === 'resume' && (
          <div className="w-full flex-1 flex flex-col space-y-3">
            {safeFileUrl ? (
              <div className="w-full h-[60vh] min-h-[380px] rounded-lg overflow-hidden border border-edge bg-surface">
                <iframe
                  src={safeFileUrl}
                  title={selectedItem.title}
                  referrerPolicy="no-referrer"
                  // Chrome blocks its built-in PDF viewer inside ANY sandboxed iframe.
                  // Same-origin API endpoints already enforce strict MIME allowlisting, nosniff, and CSP.
                  sandbox={isSameOriginResumeApi ? undefined : 'allow-scripts allow-same-origin'}
                  className="w-full h-full"
                />
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center p-12 text-center gap-3 my-auto">
                <div className="w-16 h-16 rounded-full bg-brand-soft flex items-center justify-center text-brand border border-brand/20">
                  <FileText className="w-8 h-8" />
                </div>
                <div className="font-bold text-ink">{selectedItem.title}</div>
                <p className="text-body-sm text-ink-muted">Resume document is ready for review.</p>
              </div>
            )}
            <MorphAccordion
              title="Document evidence & details"
              subtitle={selectedItem.description || 'PDF Document'}
              className="w-full"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
                <span>Submitted: {new Date(selectedItem.submittedAt).toLocaleString()}</span>
                <span>{selectedItem.description || 'PDF Document'}</span>
              </div>
            </MorphAccordion>
          </div>
        )}

        {/* 3. CERTIFICATE */}
        {selectedItem.itemType === 'certificate' && (() => {
          const certUrl = safeFileUrl || safeThumbnailUrl;
          return (
            <div className="w-full flex-1 flex flex-col space-y-3">
              <div className="w-full flex-1 min-h-[320px] flex items-center justify-center">
                {certUrl ? (
                  <DocumentOrImagePreview
                    url={certUrl}
                    title={selectedItem.title}
                    isPdfHint={Boolean(
                      certUrl.toLowerCase().includes('.pdf') || certUrl.toLowerCase().includes('/pdf'),
                    )}
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center p-12 text-center gap-3 my-auto">
                    <div className="w-20 h-20 rounded-full bg-brand-soft flex items-center justify-center text-brand border border-brand/20">
                      <Award className="w-10 h-10" />
                    </div>
                    <p className="font-bold text-ink text-body-md">{selectedItem.title}</p>
                    <p className="text-body-sm text-ink-muted">No preview document attached</p>
                  </div>
                )}
              </div>
              <MorphAccordion
                title={selectedItem.title}
                subtitle="Certificate evidence & description"
                defaultOpen={Boolean(selectedItem.description)}
                className="w-full"
              >
                <p className="text-xs leading-relaxed">
                  {selectedItem.description || 'No additional certificate description provided.'}
                </p>
              </MorphAccordion>
            </div>
          );
        })()}

        {/* 4. PROJECT */}
        {selectedItem.itemType === 'project' && (
          <div className="w-full flex-1 flex flex-col justify-center space-y-4 p-5 surface rounded-xl border border-edge">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-headline-sm font-bold text-ink">{selectedItem.title}</h3>
                {selectedItem.teamName && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-brand-soft text-brand-soft-text">
                    <Users className="w-3.5 h-3.5" />
                    <span>Team: {selectedItem.teamName}</span>
                  </span>
                )}
              </div>
              {selectedItem.description && (
                <p className="text-body-sm text-ink leading-relaxed whitespace-pre-wrap">
                  {selectedItem.description}
                </p>
              )}
            </div>

            {selectedItem.teamName && Array.isArray(selectedItem.teamMembers) && selectedItem.teamMembers.length > 0 && (
              <div className="p-3 rounded-lg bg-surface-sunken border border-edge space-y-1.5">
                <div className="text-label-xs font-bold text-ink-muted">
                  Team Members ({selectedItem.teamMembers.length})
                  {selectedItem.teamEventName ? ` · Event: ${selectedItem.teamEventName}` : ' · Standalone Project Team'}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedItem.teamMembers.map((m: any, idx: number) => (
                    <span
                      key={m.studentId || idx}
                      className="px-2 py-0.5 rounded-full text-xs bg-surface border border-edge text-ink-secondary"
                    >
                      {m.name} ({m.rollNo})
                    </span>
                  ))}
                </div>
              </div>
            )}

            {selectedItem.technologies && selectedItem.technologies.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-label-sm font-semibold text-ink-muted">Tech stack</span>
                <div className="flex flex-wrap gap-1.5">
                  {selectedItem.technologies.map((tech, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-md text-label-sm font-medium bg-brand-soft text-brand-soft-text border border-brand/20"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {safeGithubUrl && (
                <a
                  href={safeGithubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary min-h-[44px] text-body-sm inline-flex items-center gap-2"
                >
                  <FolderGit2 className="w-4 h-4 text-brand" />
                  <span>GitHub Repository</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              {safeDriveVideoUrl && (
                <a
                  href={safeDriveVideoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary min-h-[44px] text-body-sm inline-flex items-center gap-2"
                >
                  <Film className="w-4 h-4 text-brand" />
                  <span>Demo Video</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        )}

        {/* 5. ACHIEVEMENT */}
        {selectedItem.itemType === 'achievement' && (() => {
          const proofUrl = safeFileUrl || safeProofUrl;
          return (
            <div className="w-full flex-1 flex flex-col space-y-4">
              <div className="w-full flex-1 min-h-[320px] flex items-center justify-center">
                {proofUrl ? (
                  <DocumentOrImagePreview
                    url={proofUrl}
                    title={selectedItem.title}
                    isPdfHint={Boolean(
                      proofUrl.toLowerCase().includes('.pdf') || proofUrl.toLowerCase().includes('/pdf'),
                    )}
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center p-12 text-center gap-3 my-auto">
                    <div className="w-20 h-20 rounded-full bg-brand-soft flex items-center justify-center text-brand border border-brand/20">
                      <Trophy className="w-10 h-10" />
                    </div>
                    <p className="font-bold text-ink text-body-md">{selectedItem.title}</p>
                    <p className="text-body-sm text-ink-muted">No proof document attached</p>
                  </div>
                )}
              </div>

              <MorphAccordion
                title={selectedItem.title}
                subtitle={[selectedItem.category || 'Achievement', selectedItem.organization].filter(Boolean).join(' · ')}
                defaultOpen
                className="w-full"
              >
                <div className="space-y-3">
                  {selectedItem.description && (
                    <p className="text-body-sm text-ink leading-relaxed whitespace-pre-wrap">
                      {selectedItem.description}
                    </p>
                  )}

                  {proofUrl && (
                    <div className="pt-2 border-t border-edge">
                      <a
                        href={proofUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-secondary min-h-[44px] text-body-sm inline-flex items-center gap-2"
                      >
                        <Award className="w-4 h-4 text-brand" />
                        <span>Open Proof in New Tab</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </div>
              </MorphAccordion>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
