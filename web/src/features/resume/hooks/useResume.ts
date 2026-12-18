import { useState, useRef, useCallback, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { resumeApi } from '../api';
import { ResumeData } from '../types';
import { useToast } from '@/shared/ui/Toast';
import { useConfirm } from '@/shared/ui/ConfirmDialog';
import { invalidateApiCache } from '@/shared/api';
import { ONBOARDING_QUERY_KEY } from '@/shared/lib/queryClient';

export const resumeKeys = {
  all: ['resume'] as const,
  detail: () => [...resumeKeys.all, 'detail'] as const,
};

const MAX_RESUME_BYTES = 10 * 1024 * 1024;

function extractResumeError(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const resp = (err as { response?: { data?: { message?: string } } }).response;
    if (resp?.data?.message) return resp.data.message;
    if (err instanceof Error && err.message) return err.message;
  }
  return fallback;
}

async function hasPdfMagicBytes(file: File): Promise<boolean> {
  try {
    const slice = file.slice(0, 5);
    let bytes: Uint8Array;
    if (typeof slice.arrayBuffer === 'function') {
      const buf = await slice.arrayBuffer();
      bytes = new Uint8Array(buf);
    } else if (typeof FileReader !== 'undefined') {
      bytes = await new Promise<Uint8Array>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
        reader.onerror = () => reject(reader.error);
        reader.readAsArrayBuffer(slice);
      });
    } else {
      return true;
    }
    // Check %PDF- (0x25 0x50 0x44 0x46 0x2D)
    return (
      bytes.length >= 5 &&
      bytes[0] === 0x25 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x44 &&
      bytes[3] === 0x46 &&
      bytes[4] === 0x2d
    );
  } catch {
    return false;
  }
}

export function useResume() {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      uploadAbortRef.current?.abort();
      uploadAbortRef.current = null;
    };
  }, []);

  const { data, isPending, isError, refetch } = useQuery<ResumeData | null>({
    queryKey: resumeKeys.detail(),
    queryFn: async () => {
      const res = await resumeApi.getResume();
      if (Array.isArray(res)) {
        return res.length > 0 ? res[0] : null;
      }
      return (res as ResumeData | null | undefined) ?? null;
    },
    staleTime: 2 * 60_000,
  });

  const loadResume = useCallback(async () => {
    setActionError(null);
    await refetch();
  }, [refetch]);

  const handleDelete = async () => {
    if (uploading || deleting) return;
    const confirmed = await confirm({
      title: 'Delete your resume?',
      description: 'Your uploaded resume will be removed from your profile. This cannot be undone.',
      confirmLabel: 'Delete resume',
      tone: 'danger',
    });
    if (!confirmed || !isMountedRef.current) return;
    setDeleting(true);
    setActionError(null);
    try {
      await resumeApi.deleteResume();
      if (!isMountedRef.current) return;
      queryClient.setQueryData<ResumeData | null>(resumeKeys.detail(), null);
      setUploadSuccess(false);
      invalidateApiCache();
      void queryClient.invalidateQueries({ queryKey: resumeKeys.detail() });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
      void queryClient.invalidateQueries({ queryKey: ONBOARDING_QUERY_KEY });
      showToast('Resume deleted.');
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      const notice = extractResumeError(err, 'Could not delete your resume. Please try again.');
      setActionError(notice);
      showToast(notice, 'error');
    } finally {
      if (isMountedRef.current) {
        setDeleting(false);
      }
    }
  };

  const handleCancelUpload = useCallback(() => {
    if (uploadAbortRef.current) {
      uploadAbortRef.current.abort();
      uploadAbortRef.current = null;
    }
    setUploading(false);
    setUploadProgress(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    showToast('Upload cancelled. Your existing resume is unchanged.', 'info');
  }, [showToast]);

  const processResumeFile = useCallback(
    async (file: File) => {
      if (uploading || deleting) return;

      const isPdfType =
        file.type === 'application/pdf' ||
        (file.type === '' && file.name.toLowerCase().endsWith('.pdf'));

      if (!isPdfType) {
        setActionError('Choose a PDF file.');
        showToast('Choose a PDF file.', 'error');
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
      }

      if (file.size > MAX_RESUME_BYTES) {
        setActionError('Resume file size must be under 10 MB.');
        showToast('Resume file size must be under 10 MB.', 'error');
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
      }

      const validHeader = await hasPdfMagicBytes(file);
      if (!isMountedRef.current) return;
      if (!validHeader) {
        setActionError('The selected file does not appear to be a valid PDF.');
        showToast('The selected file does not appear to be a valid PDF.', 'error');
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
      }

      setUploading(true);
      setUploadProgress(0);
      setActionError(null);
      setUploadSuccess(false);

      const controller = new AbortController();
      uploadAbortRef.current = controller;

      const formData = new FormData();
      formData.append('resume', file);

      try {
        await resumeApi.uploadResume(
          formData,
          (ev) => {
            if (!isMountedRef.current || controller.signal.aborted) return;
            if (ev.total && ev.total > 0 && typeof ev.loaded === 'number') {
              const pct = Math.max(0, Math.min(100, Math.round((ev.loaded * 100) / ev.total)));
              setUploadProgress(pct);
            }
          },
          controller.signal,
        );
        if (!isMountedRef.current || controller.signal.aborted) return;
        setUploadProgress(100);
        setUploadSuccess(true);
        showToast('Resume uploaded successfully!');
        invalidateApiCache();
        await refetch();
        void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        void queryClient.invalidateQueries({ queryKey: ['profile'] });
        void queryClient.invalidateQueries({ queryKey: ONBOARDING_QUERY_KEY });
      } catch (err: unknown) {
        if (!isMountedRef.current || controller.signal.aborted) return;
        const errName = err instanceof Error ? err.name : '';
        if (errName === 'AbortError' || errName === 'CanceledError') return;
        const notice = extractResumeError(err, 'Upload failed. Please try again.');
        setActionError(notice);
        showToast(notice, 'error');
      } finally {
        if (uploadAbortRef.current === controller) {
          uploadAbortRef.current = null;
        }
        if (isMountedRef.current) {
          setUploading(false);
          setUploadProgress(0);
          if (fileInputRef.current) {
            fileInputRef.current.value = '';
          }
        }
      }
    },
    [uploading, deleting, queryClient, refetch, showToast],
  );

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processResumeFile(file);
  };

  const handleFileDrop = async (file: File) => {
    await processResumeFile(file);
  };

  return {
    resumeData: data ?? null,
    loading: isPending && data === undefined,
    uploading,
    uploadProgress,
    deleting,
    error: actionError ?? (isError && data === undefined ? "Couldn't load your resume status." : null),
    uploadSuccess,
    fileInputRef,
    loadResume,
    handleDelete,
    handleCancelUpload,
    handleFileSelect,
    handleFileDrop,
  };
}
