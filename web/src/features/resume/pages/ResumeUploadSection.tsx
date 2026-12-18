import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, FileCheck2, Sparkles, Download, CheckCircle2 } from 'lucide-react';
import { SkeletonPage } from '@/shared/ui/Skeleton';
import { AsymGrid, AsymFeatured, AsymSide, AsymAccent } from '@/shared/layout/AsymLayout';
import { BentoCard } from '@/shared/motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';
import { MOTION_SPRINGS, transitionReduced } from '@/shared/lib/motion';
import { useResume } from '../hooks/useResume';
import { ResumeUploadCard, ResumeStatusCard } from '../components';
import { resolveMediaUrl } from '@/shared/api';
import { safeUrl } from '@/shared/utils/safeUrl';

const ATS_CHECKLIST = [
  {
    title: 'Clear Section Headings',
    body: 'Education, Technical Skills, Projects, Experience, and Certifications.',
  },
  {
    title: 'Impact Statements',
    body: 'Use action verbs and quantify outcomes.',
  },
  {
    title: 'Machine Readable',
    body: 'Avoid tables, multi-column nesting, icons as text, or scanned images.',
  },
  {
    title: 'Live Links',
    body: 'Ensure GitHub, LinkedIn, and project URLs are hyperlinked.',
  },
];

export const ResumeUploadSection: React.FC = () => {
  const shouldReduce = useReducedMotion();
  const {
    resumeData,
    loading,
    uploading,
    uploadProgress,
    deleting,
    error,
    fileInputRef,
    loadResume,
    handleDelete,
    handleCancelUpload,
    handleFileSelect,
    handleFileDrop,
  } = useResume();

  if (loading) {
    return <SkeletonPage label="Loading resume details" cards={2} rows={3} />;
  }

  const downloadUrl = resumeData?.fileUrl
    ? safeUrl(resolveMediaUrl(resumeData.fileUrl), { allowRelative: true })
    : undefined;
  const atsStatus = resumeData?.status === 'APPROVED' ? 'Verified' : resumeData ? 'Under Review' : 'Missing';

  return (
    <div className="space-y-6 text-left" role="region" aria-label="Upload existing resume">
      {error && (
        <div
          className="p-4 bg-status-bg-rejected border border-edge-strong rounded-2xl text-status-rejected text-body-sm flex items-center justify-between gap-3"
          role="alert"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadResume}
            className="font-bold underline cursor-pointer min-h-[44px] px-2"
          >
            Retry
          </button>
        </div>
      )}

      <AsymGrid>
        <AsymFeatured cols="7">
          <div className="space-y-4">
            <header className="space-y-1">
              <h2 className="text-headline-sm font-bold text-ink font-heading">
                Upload existing resume
              </h2>
              <p className="text-body-sm text-ink-secondary max-w-xl">
                Upload your official academic/professional PDF for campus placement drives.
              </p>
            </header>

            {resumeData && (
              <ResumeStatusCard
                resume={resumeData}
                deleting={deleting}
                disabled={uploading}
                onDelete={handleDelete}
              />
            )}

            <ResumeUploadCard
              uploading={uploading}
              uploadProgress={uploadProgress}
              disabled={deleting}
              fileInputRef={fileInputRef}
              onFileSelect={handleFileSelect}
              onFileDrop={(file) => void handleFileDrop(file)}
              onCancelUpload={handleCancelUpload}
              hasResume={Boolean(resumeData)}
            />
          </div>
        </AsymFeatured>

        <AsymSide cols="5">
          <AsymAccent className="shadow-none hover:translate-y-0 hover:shadow-none">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-heading text-body-md font-bold text-ink flex items-center gap-2">
                  <FileCheck2 size={16} className="text-brand shrink-0" aria-hidden="true" />
                  <span>ATS Readiness</span>
                </h3>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={atsStatus}
                    initial={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                    transition={shouldReduce ? transitionReduced : MOTION_SPRINGS.spring}
                    className={`badge ${resumeData?.status === 'APPROVED' ? 'badge-approved' : 'badge-pending'} text-label-xs`}
                  >
                    {atsStatus}
                  </motion.span>
                </AnimatePresence>
              </div>
              <p className="text-body-xs text-ink-secondary leading-relaxed">
                Recruiters filter resumes using ATS. Use clean headers, bulleted impact metrics, and standard PDF formatting.
              </p>
              <div className="space-y-1.5 pt-1 text-label-xs font-mono text-ink-secondary">
                <div>Format: <span className="font-bold text-ink">Standard PDF</span></div>
                <div>Status: <span className="text-ink">{resumeData?.status || 'NOT UPLOADED'}</span></div>
              </div>
            </div>

            {downloadUrl && (
              <div className="mt-4 pt-3 border-t border-brand/20 flex items-center justify-between">
                <a
                  href={downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary text-xs px-4 py-2 rounded-full inline-flex items-center gap-1.5 min-h-[44px]"
                >
                  <Download size={13} aria-hidden="true" />
                  <span>Download Active Resume</span>
                </a>
              </div>
            )}
          </AsymAccent>

          <BentoCard className="space-y-4">
            <h3 className="font-heading text-body-md font-bold text-ink flex items-center gap-2">
              <Sparkles size={16} className="text-brand" aria-hidden="true" />
              <span>ATS Best Practices & Guidelines</span>
            </h3>
            <ul className="space-y-2.5 text-xs text-ink-secondary leading-relaxed">
              {ATS_CHECKLIST.map((item) => (
                <li key={item.title} className="flex items-start gap-2">
                  <CheckCircle2 size={14} className="text-status-approved shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    <strong className="text-ink">{item.title}:</strong> {item.body}
                  </span>
                </li>
              ))}
            </ul>
          </BentoCard>
        </AsymSide>
      </AsymGrid>
    </div>
  );
};

export default ResumeUploadSection;
