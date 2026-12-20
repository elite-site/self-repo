import { client } from '@/shared/api/client';
import type { LeetCodeProfileDto } from '../types';

export interface MyLeetCodeResponse {
  connected: boolean;
  handle: string | null;
  profile: LeetCodeProfileDto | null;
}

export async function getMyLeetCodeProfile(): Promise<MyLeetCodeResponse> {
  const res = await client.get<MyLeetCodeResponse>('/student/leetcode/me');
  return res.data;
}

export async function getLeetCodeProfile(username: string): Promise<LeetCodeProfileDto> {
  const res = await client.get<LeetCodeProfileDto>(
    `/student/leetcode/profile/${encodeURIComponent(username.trim())}`,
  );
  return res.data;
}
