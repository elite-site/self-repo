import { useState, useEffect, useMemo, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { profileApi } from '../api';
import { profileKeys } from './useProfile';
import { StudentProfile } from '../types';
import { normalizeSocialLink, type SocialLinkKind } from '@/shared/utils/socialLinks';
import { compressImageToWebP } from '@/shared/utils/cropImage';
import { invalidateApiCache } from '@/shared/api';
import { ONBOARDING_QUERY_KEY, SESSION_QUERY_KEY } from '@/shared/lib/queryClient';
import { useToast } from '@/shared/ui/Toast';
import { useConfirm } from '@/shared/ui/ConfirmDialog';

function extractApiErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const resp = (err as { response?: { data?: { message?: string } } }).response;
    if (resp?.data?.message) return resp.data.message;
  }
  return fallback;
}

export function useEditProfile(onPhotoChangeProp?: (newUrl: string | null) => void) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();

  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [removingPhoto, setRemovingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [bio, setBio] = useState('');
  const [specialQualities, setSpecialQualities] = useState('');
  const [githubUrl, setGithubUrlState] = useState('');
  const [linkedinUrl, setLinkedinUrlState] = useState('');
  const [leetcodeUrl, setLeetcodeUrlState] = useState('');
  const [codechefUrl, setCodechefUrlState] = useState('');
  const [hackerrankUrl, setHackerrankUrlState] = useState('');
  const [codeforcesUrl, setCodeforcesUrlState] = useState('');
  const [portfolioUrl, setPortfolioUrlState] = useState('');
  const [linkErrors, setLinkErrors] = useState<Partial<Record<SocialLinkKind, string>>>({});

  // Crop state
  const [isCropModalOpen, setIsCropModalOpen] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const hydratedFormRef = useRef(false);
  const [savedSnapshot, setSavedSnapshot] = useState({
    bio: '',
    specialQualities: '',
    githubUrl: '',
    linkedinUrl: '',
    leetcodeUrl: '',
    codechefUrl: '',
    hackerrankUrl: '',
    codeforcesUrl: '',
    portfolioUrl: '',
  });

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  const editProfileKey = [...profileKeys.all, 'edit'] as const;

  const { data: profile = null, isPending, isError, refetch } = useQuery<StudentProfile>({
    queryKey: editProfileKey,
    queryFn: () => profileApi.getProfile(),
    staleTime: 2 * 60_000,
  });

  useEffect(() => {
    if (!profile || hydratedFormRef.current) return;
    hydratedFormRef.current = true;
    const initialSnapshot = {
      bio: profile.bio || '',
      specialQualities: profile.specialQualities || '',
      githubUrl: profile.githubUrl || '',
      linkedinUrl: profile.linkedinUrl || '',
      leetcodeUrl: profile.leetcodeUrl || '',
      codechefUrl: profile.codechefUrl || '',
      hackerrankUrl: profile.hackerrankUrl || '',
      codeforcesUrl: profile.codeforcesUrl || '',
      portfolioUrl: profile.portfolioUrl || '',
    };
    setBio(initialSnapshot.bio);
    setSpecialQualities(initialSnapshot.specialQualities);
    setGithubUrlState(initialSnapshot.githubUrl);
    setLinkedinUrlState(initialSnapshot.linkedinUrl);
    setLeetcodeUrlState(initialSnapshot.leetcodeUrl);
    setCodechefUrlState(initialSnapshot.codechefUrl);
    setHackerrankUrlState(initialSnapshot.hackerrankUrl);
    setCodeforcesUrlState(initialSnapshot.codeforcesUrl);
    setPortfolioUrlState(initialSnapshot.portfolioUrl);
    setSavedSnapshot(initialSnapshot);
  }, [profile]);

  const isDirty = useMemo(() => {
    if (!hydratedFormRef.current) return false;
    return (
      bio !== savedSnapshot.bio ||
      specialQualities !== savedSnapshot.specialQualities ||
      githubUrl !== savedSnapshot.githubUrl ||
      linkedinUrl !== savedSnapshot.linkedinUrl ||
      leetcodeUrl !== savedSnapshot.leetcodeUrl ||
      codechefUrl !== savedSnapshot.codechefUrl ||
      hackerrankUrl !== savedSnapshot.hackerrankUrl ||
      codeforcesUrl !== savedSnapshot.codeforcesUrl ||
      portfolioUrl !== savedSnapshot.portfolioUrl
    );
  }, [
    bio,
    specialQualities,
    githubUrl,
    linkedinUrl,
    leetcodeUrl,
    codechefUrl,
    hackerrankUrl,
    codeforcesUrl,
    portfolioUrl,
    savedSnapshot,
  ]);

  useEffect(() => {
    if (!isDirty || saving) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty, saving]);

  const clearLinkError = (kind: SocialLinkKind) => {
    setLinkErrors((prev) => {
      if (!prev[kind]) return prev;
      const next = { ...prev };
      delete next[kind];
      return next;
    });
  };

  const setGithubUrl = (val: string) => {
    setGithubUrlState(val);
    clearLinkError('github');
  };
  const setLinkedinUrl = (val: string) => {
    setLinkedinUrlState(val);
    clearLinkError('linkedin');
  };
  const setLeetcodeUrl = (val: string) => {
    setLeetcodeUrlState(val);
    clearLinkError('leetcode');
  };
  const setCodechefUrl = (val: string) => {
    setCodechefUrlState(val);
    clearLinkError('codechef');
  };
  const setHackerrankUrl = (val: string) => {
    setHackerrankUrlState(val);
    clearLinkError('hackerrank');
  };
  const setCodeforcesUrl = (val: string) => {
    setCodeforcesUrlState(val);
    clearLinkError('codeforces');
  };
  const setPortfolioUrl = (val: string) => {
    setPortfolioUrlState(val);
    clearLinkError('portfolio');
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (saving) return;
    setActionError(null);
    setSuccess(false);

    const normalized = {
      github: normalizeSocialLink('github', githubUrl),
      linkedin: normalizeSocialLink('linkedin', linkedinUrl),
      leetcode: normalizeSocialLink('leetcode', leetcodeUrl),
      codechef: normalizeSocialLink('codechef', codechefUrl),
      hackerrank: normalizeSocialLink('hackerrank', hackerrankUrl),
      codeforces: normalizeSocialLink('codeforces', codeforcesUrl),
      portfolio: normalizeSocialLink('portfolio', portfolioUrl),
    };

    const nextLinkErrors: Partial<Record<SocialLinkKind, string>> = {};
    (Object.keys(normalized) as SocialLinkKind[]).forEach((kind) => {
      if (!normalized[kind].ok && normalized[kind].error) {
        nextLinkErrors[kind] = normalized[kind].error;
      }
    });

    if (Object.keys(nextLinkErrors).length > 0) {
      setLinkErrors(nextLinkErrors);
      setActionError('Please fix the highlighted link fields before saving.');
      return;
    }

    setLinkErrors({});
    setSaving(true);

    try {
      const payload = {
        bio,
        specialQualities,
        githubUrl: normalized.github.value,
        linkedinUrl: normalized.linkedin.value,
        leetcodeUrl: normalized.leetcode.value,
        codechefUrl: normalized.codechef.value,
        hackerrankUrl: normalized.hackerrank.value,
        codeforcesUrl: normalized.codeforces.value,
        portfolioUrl: normalized.portfolio.value,
      };
      const updated = await profileApi.updateProfile(payload);
      queryClient.setQueryData<StudentProfile>(editProfileKey, updated);
      const nextSnapshot = {
        bio: updated.bio ?? bio,
        specialQualities: updated.specialQualities ?? specialQualities,
        githubUrl: updated.githubUrl ?? normalized.github.value,
        linkedinUrl: updated.linkedinUrl ?? normalized.linkedin.value,
        leetcodeUrl: updated.leetcodeUrl ?? normalized.leetcode.value,
        codechefUrl: updated.codechefUrl ?? normalized.codechef.value,
        hackerrankUrl: updated.hackerrankUrl ?? normalized.hackerrank.value,
        codeforcesUrl: updated.codeforcesUrl ?? normalized.codeforces.value,
        portfolioUrl: updated.portfolioUrl ?? normalized.portfolio.value,
      };
      setBio(nextSnapshot.bio);
      setSpecialQualities(nextSnapshot.specialQualities);
      setGithubUrlState(nextSnapshot.githubUrl);
      setLinkedinUrlState(nextSnapshot.linkedinUrl);
      setLeetcodeUrlState(nextSnapshot.leetcodeUrl);
      setCodechefUrlState(nextSnapshot.codechefUrl);
      setHackerrankUrlState(nextSnapshot.hackerrankUrl);
      setCodeforcesUrlState(nextSnapshot.codeforcesUrl);
      setPortfolioUrlState(nextSnapshot.portfolioUrl);
      setSavedSnapshot(nextSnapshot);
      setSuccess(true);
      showToast('Profile updated successfully!');
      invalidateApiCache();
      void queryClient.invalidateQueries({ queryKey: profileKeys.overview() });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ONBOARDING_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ['codechef'] });
      void queryClient.invalidateQueries({ queryKey: ['github'] });
      void queryClient.invalidateQueries({ queryKey: ['leetcode-me'] });
      void queryClient.invalidateQueries({ queryKey: ['leetcode-profile'] });
    } catch (err: unknown) {
      setActionError(extractApiErrorMessage(err, 'Failed to update profile.'));
      showToast('Failed to update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setPhotoError('Please select a valid image file.');
      return;
    }

    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }

    const objUrl = URL.createObjectURL(file);
    objectUrlRef.current = objUrl;
    setCropImageSrc(objUrl);
    setIsCropModalOpen(true);
    setPhotoError(null);
    e.target.value = '';
  };

  const handleCropComplete = async (croppedBlob: Blob) => {
    setIsCropModalOpen(false);
    setUploadingPhoto(true);
    setPhotoError(null);

    try {
      const MAX_DIRECT_WEBP_BYTES = 2 * 1024 * 1024;
      const webpBlob =
        croppedBlob.type === 'image/webp' && croppedBlob.size <= MAX_DIRECT_WEBP_BYTES
          ? croppedBlob
          : await compressImageToWebP(croppedBlob);
      const formData = new FormData();
      formData.append('photo', webpBlob, 'profile.webp');

      const res = await profileApi.uploadProfilePhoto(formData);
      if (res.photoUrl) {
        queryClient.setQueryData<StudentProfile>(editProfileKey, (prev) =>
          prev ? { ...prev, photoUrl: res.photoUrl } : prev,
        );
        if (onPhotoChangeProp) onPhotoChangeProp(res.photoUrl);
        showToast('Photo uploaded successfully!');
        invalidateApiCache();
        void queryClient.invalidateQueries({ queryKey: profileKeys.overview() });
        void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        void queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
        void queryClient.invalidateQueries({ queryKey: ONBOARDING_QUERY_KEY });
      }
    } catch (err: unknown) {
      setPhotoError(extractApiErrorMessage(err, 'Failed to upload photo.'));
      showToast('Failed to upload photo.', 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    const confirmed = await confirm({
      title: 'Remove profile photo?',
      description: 'Your photo will be deleted and your initials will be displayed instead.',
      confirmLabel: 'Remove photo',
      tone: 'danger',
    });
    if (!confirmed) return;

    setRemovingPhoto(true);
    setPhotoError(null);
    try {
      await profileApi.deleteProfilePhoto();
      queryClient.setQueryData<StudentProfile>(editProfileKey, (prev) =>
        prev ? { ...prev, photoUrl: undefined } : prev,
      );
      if (onPhotoChangeProp) onPhotoChangeProp(null);
      showToast('Photo removed.');
      invalidateApiCache();
      void queryClient.invalidateQueries({ queryKey: profileKeys.overview() });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ONBOARDING_QUERY_KEY });
    } catch (err: unknown) {
      setPhotoError(extractApiErrorMessage(err, 'Failed to remove photo.'));
    } finally {
      setRemovingPhoto(false);
    }
  };

  return {
    profile,
    loading: isPending && !profile,
    loadError: Boolean(isError && !profile),
    refetch,
    isDirty,
    saving,
    uploadingPhoto,
    removingPhoto,
    photoError,
    error: actionError ?? (isError && !profile ? 'Could not load profile. Please refresh.' : null),
    success,
    bio,
    setBio,
    specialQualities,
    setSpecialQualities,
    githubUrl,
    setGithubUrl,
    linkedinUrl,
    setLinkedinUrl,
    leetcodeUrl,
    setLeetcodeUrl,
    codechefUrl,
    setCodechefUrl,
    hackerrankUrl,
    setHackerrankUrl,
    codeforcesUrl,
    setCodeforcesUrl,
    portfolioUrl,
    setPortfolioUrl,
    linkErrors,
    fileInputRef,
    isCropModalOpen,
    setIsCropModalOpen,
    cropImageSrc,
    handleSave,
    handlePhotoSelect,
    handleCropComplete,
    handleRemovePhoto,
  };
}
