import { client } from '@/shared/api/client';
import { getStudentOAuthAuthorizeUrl } from '@/shared/api';

export const authApi = {
  getOAuthAuthorizeUrl(returnToPath?: string): string {
    const baseUrl = getStudentOAuthAuthorizeUrl();
    if (!returnToPath || typeof window === 'undefined') {
      return baseUrl;
    }
    const normalizedPath = returnToPath.startsWith('/') ? returnToPath : `/${returnToPath}`;
    if (normalizedPath.startsWith('//') || normalizedPath.startsWith('/\\')) {
      return baseUrl;
    }
    try {
      const url = new URL(baseUrl, window.location.origin);
      url.searchParams.set('return_to', `${window.location.origin}${normalizedPath}`);
      return url.toString();
    } catch {
      return baseUrl;
    }
  },

  async logout(): Promise<{ success: boolean }> {
    const res = await client.post('/student/logout');
    return res.data;
  },
};
