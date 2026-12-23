import crypto from 'crypto';
import * as repo from '../github.repository';
import { env } from '../../../config/env';
import { githubSyncService } from './github.sync.service';
import { GithubSyncTrigger } from '@prisma/client';
import { logger } from '../../../utils/logger';
import type { AllowedGithubReturnPath } from '../github.schemas';

export class GithubAccountError extends Error {
  statusCode: number;
  code?: string;
  constructor(statusCode: number, message: string, code?: string) {
    super(message);
    this.name = 'GithubAccountError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class GithubAccountService {
  /**
   * Generates a GitHub OAuth authorization URL with state and PKCE verifier.
   * State and verifier are persisted in GithubOAuthState for 10 minutes.
   */
  async createConnectUrl(
    studentId: string,
    returnTo: AllowedGithubReturnPath = '/github'
  ): Promise<string> {
    const student = await repo.findStudentById(studentId);
    if (!student) {
      throw new GithubAccountError(404, 'Student not found', 'STUDENT_NOT_FOUND');
    }

    // Generate high-entropy state and PKCE verifier/challenge
    const state = crypto.randomBytes(32).toString('hex');
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');

    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes expiry

    await repo.createGithubOAuthState({
      studentId,
      state,
      codeVerifier,
      expiresAt,
      returnTo,
    });

    const params = new URLSearchParams({
      client_id: env.GITHUB_OAUTH_CLIENT_ID,
      redirect_uri: env.GITHUB_OAUTH_REDIRECT_URI,
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      // No repo scope, public profile only
    });

    return `https://github.com/login/oauth/authorize?${params.toString()}`;
  }

  /**
   * Validates OAuth state, exchanges code for user token using PKCE verifier,
   * queries GitHub user info, ensures single user link, upserts account,
   * immediately discards user token, and enqueues initial sync.
   */
  async handleCallback(studentId: string, code: string, state: string) {
    const stateRecord = await repo.findGithubOAuthStateByState(state);

    if (!stateRecord) {
      throw new GithubAccountError(400, 'Invalid OAuth state parameter', 'INVALID_STATE');
    }

    if (stateRecord.usedAt) {
      throw new GithubAccountError(400, 'OAuth state has already been used', 'STATE_ALREADY_USED');
    }

    if (new Date() > stateRecord.expiresAt) {
      throw new GithubAccountError(400, 'OAuth session expired. Please connect again.', 'STATE_EXPIRED');
    }

    if (stateRecord.studentId !== studentId) {
      throw new GithubAccountError(403, 'OAuth state does not match the active student session', 'STATE_STUDENT_MISMATCH');
    }

    // Mark state as consumed atomically (single-use, prevents TOCTOU replay)
    const consumed = await repo.markGithubOAuthStateUsed(stateRecord.id, new Date());
    if (consumed.count === 0) {
      throw new GithubAccountError(400, 'OAuth state has already been used', 'STATE_ALREADY_USED');
    }

    // Exchange authorization code for user access token with PKCE code_verifier
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'Self-Introduction-Portal/1.0',
      },
      body: JSON.stringify({
        client_id: env.GITHUB_OAUTH_CLIENT_ID,
        client_secret: env.GITHUB_OAUTH_CLIENT_SECRET,
        code,
        redirect_uri: env.GITHUB_OAUTH_REDIRECT_URI,
        code_verifier: stateRecord.codeVerifier,
      }),
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || tokenData.error || !tokenData.access_token) {
      throw new GithubAccountError(
        400,
        tokenData.error_description || tokenData.error || 'Failed to exchange authorization code with GitHub',
        'GITHUB_OAUTH_EXCHANGE_FAILED'
      );
    }

    const userToken = tokenData.access_token;

    // Fetch user public profile
    const userRes = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${userToken}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'Self-Introduction-Portal/1.0',
        'X-GitHub-Api-Version': env.GITHUB_API_VERSION,
      },
    });

    if (!userRes.ok) {
      throw new GithubAccountError(502, 'Failed to fetch user profile from GitHub API', 'GITHUB_USER_FETCH_FAILED');
    }

    const githubUser = await userRes.json();
    // User token is never persisted in database or logs — discarded immediately here.

    const githubUserId = BigInt(githubUser.id);

    // Ensure this GitHub account is not already linked to another student
    const existingOther = await repo.findGithubAccountByUserId(githubUserId);

    if (existingOther && existingOther.studentId !== studentId) {
      throw new GithubAccountError(
        409,
        'This GitHub account is already linked to another student portfolio.',
        'GITHUB_ACCOUNT_ALREADY_LINKED'
      );
    }

    // Upsert GithubAccount for this student
    const account = await repo.upsertConnectedGithubAccount({
      studentId,
      githubUserId,
      login: githubUser.login,
      avatarUrl: githubUser.avatar_url || null,
    });

    // Enqueue initial sync in background
    githubSyncService.queueSync(studentId, GithubSyncTrigger.CONNECT).catch((err) => {
      logger.error('[GitHubSync] Initial connect sync failed', { studentId, err });
    });

    const returnTo: AllowedGithubReturnPath =
      stateRecord.returnTo === '/onboarding' ? '/onboarding' : '/github';

    return {
      id: account.id,
      login: account.login,
      avatarUrl: account.avatarUrl,
      githubUserId: String(account.githubUserId),
      returnTo,
    };
  }

  /**
   * Disconnect GitHub: deletes GithubAccount, GithubRepo, and GithubStudentSkill.
   * All legacy manual data (Student, Project, StudentSkill) remains intact.
   */
  async disconnect(studentId: string): Promise<void> {
    await repo.deleteGithubConnection(studentId);
  }

  /**
   * Sets githubReminderSnoozedUntil to now + 7 days
   */
  async snoozeReminder(studentId: string): Promise<{ snoozedUntil: Date }> {
    const snoozedUntil = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await repo.updateStudentGithubReminder(studentId, snoozedUntil);
    return { snoozedUntil };
  }

  /**
   * Returns lightweight summary of GitHub status and counts without repo rows.
   */
  async getSummary(studentId: string) {
    const student = await repo.findStudentGithubSummary(studentId);

    if (!student || !student.githubAccount) {
      return {
        connected: false,
        login: null,
        lastSyncedAt: null,
        syncStatus: null,
        reminderSnoozedUntil: student?.githubReminderSnoozedUntil || null,
        repoCount: 0,
        showcasedCount: 0,
      };
    }

    const [repoCount, showcasedCount] = await Promise.all([
      repo.countActiveGithubRepos(studentId),
      repo.countShowcasedActiveGithubRepos(studentId),
    ]);

    return {
      connected: true,
      login: student.githubAccount.login,
      lastSyncedAt: student.githubAccount.lastSyncedAt,
      syncStatus: student.githubAccount.syncStatus,
      reminderSnoozedUntil: student.githubReminderSnoozedUntil,
      repoCount,
      showcasedCount,
    };
  }

  /**
   * Returns current GitHub integration status, account details, cooldown,
   * repos, showcased repos, and computed skills with BigInt values serialized to string.
   */
  async getStatus(studentId: string) {
    const student = await repo.findStudentForGithubStatus(studentId);

    if (!student || !student.githubAccount) {
      return {
        connected: false,
        account: null,
        cooldownRemainingSeconds: 0,
        dailySyncsRemaining: env.GITHUB_SYNC_DAILY_CAP,
        repos: [],
        showcasedRepos: [],
        skills: [],
        reminderSnoozedUntil: student?.githubReminderSnoozedUntil || null,
      };
    }

    const account = student.githubAccount;
    const now = new Date();

    let cooldownRemainingSeconds = 0;
    if (account.nextSyncAllowedAt && account.nextSyncAllowedAt > now) {
      cooldownRemainingSeconds = Math.max(0, Math.ceil((account.nextSyncAllowedAt.getTime() - now.getTime()) / 1000));
    }

    let dailyCount = account.manualSyncCountToday;
    if (account.manualSyncDay) {
      const isToday = account.manualSyncDay.toISOString().slice(0, 10) === now.toISOString().slice(0, 10);
      if (!isToday) {
        dailyCount = 0;
      }
    }
    const dailySyncsRemaining = Math.max(0, env.GITHUB_SYNC_DAILY_CAP - dailyCount);

    const [repos, skills, profile] = await Promise.all([
      repo.findStatusRepos(studentId),
      repo.findGithubStudentSkills(studentId),
      repo.findStudentProfileWithSkills(studentId),
    ]);

    let currentSkills = skills;
    if (repos.length > 0 && currentSkills.length === 0) {
      try {
        await githubSyncService.recomputeStudentSkills(studentId);
        currentSkills = await repo.findGithubStudentSkills(studentId);
      } catch {
        // Continue with currentSkills
      }
    }

    const serializedRepos = repos.map((r) => ({
      ...r,
      githubRepoId: String(r.githubRepoId),
      stargazersCount: r.stars ?? 0,
    }));

    const totalStarsCount = serializedRepos.reduce((sum, r) => sum + (r.stars || 0), 0);

    const serializedAccount = {
      id: account.id,
      studentId: account.studentId,
      githubUserId: String(account.githubUserId),
      login: account.login,
      avatarUrl: account.avatarUrl,
      connectedAt: account.connectedAt,
      lastSyncedAt: account.lastSyncedAt,
      nextSyncAllowedAt: account.nextSyncAllowedAt,
      syncStatus: account.syncStatus,
      syncError: account.syncError,
      manualSyncCountToday: dailyCount,
      publicReposCount: serializedRepos.length,
      totalStarsCount,
    };

    const showcasedRepos = serializedRepos
      .filter((r) => r.isShowcased)
      .sort((a, b) => (a.showcaseRank || 999) - (b.showcaseRank || 999));

    const showcasedSkillIds = (profile?.skills || []).map((s) => s.skillId);
    const hasCustomizedShowcase = showcasedSkillIds.length > 0;
    const showcasedSet = new Set(showcasedSkillIds);

    const serializedSkills = currentSkills.map((s) => ({
      ...s,
      name: s.skill?.name || '',
      category: s.skill?.category || null,
      totalBytes: String(s.totalBytes),
      isShowcased: hasCustomizedShowcase ? showcasedSet.has(s.skillId) : true,
    }));

    return {
      connected: true,
      account: serializedAccount,
      cooldownRemainingSeconds,
      dailySyncsRemaining,
      repos: serializedRepos,
      showcasedRepos,
      skills: serializedSkills,
      showcasedSkillIds: hasCustomizedShowcase
        ? showcasedSkillIds
        : serializedSkills.map((s) => s.skillId),
      reminderSnoozedUntil: student.githubReminderSnoozedUntil,
    };
  }
}

export const githubAccountService = new GithubAccountService();
