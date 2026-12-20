import { useQuery } from '@tanstack/react-query';
import { getLeetCodeProfile, getMyLeetCodeProfile } from '../api';

export function useMyLeetCodeProfile() {
  return useQuery({
    queryKey: ['leetcode-me'],
    queryFn: getMyLeetCodeProfile,
    staleTime: 10 * 60 * 1000,
    retry: false,
  });
}

export function useLeetCodeProfile(username: string) {
  const clean = username.trim();
  return useQuery({
    queryKey: ['leetcode-profile', clean.toLowerCase()],
    queryFn: () => getLeetCodeProfile(clean),
    enabled: clean.length > 0,
    staleTime: 10 * 60 * 1000,
    retry: false,
  });
}
