import crypto from 'crypto';
import { codeChefClient } from '../../../infrastructure/codechef.client';
import * as repo from '../codechef.repository';
import { computeCodeChefStars, CODECHEF_LIMITS } from '../codechef.constants';
import { logger } from '../../../utils/logger';
import type { CodeChefSyncTrigger } from '@prisma/client';

export async function executeSync(
  accountId: string,
  handle: string,
  trigger: CodeChefSyncTrigger,
): Promise<{ success: boolean; error?: string }> {
  const startTime = Date.now();
  let apiCalls = 0;

  try {
    const summary = await codeChefClient.fetchSummary(handle);
    apiCalls++;

    const profile = await codeChefClient.fetchProfile(handle);
    apiCalls++;

    const contests = await codeChefClient.fetchContests(handle);
    apiCalls++;

    const stats = await codeChefClient.fetchStats(handle);
    apiCalls++;

    const heatmap = await codeChefClient.fetchHeatmap(handle);
    apiCalls++;

    let badges = null;
    if (!summary || summary.badgesCount > 0) {
      badges = await codeChefClient.fetchBadges(handle);
      apiCalls++;
    }

    const failedEndpoints: string[] = [];
    if (!summary) failedEndpoints.push('summary');
    if (!profile) failedEndpoints.push('profile');
    if (!contests) failedEndpoints.push('contests');
    if (!stats) failedEndpoints.push('stats');
    if (!heatmap) failedEndpoints.push('heatmap');

    const allFailed = failedEndpoints.length === 5;
    if (allFailed) {
      const durationMs = Date.now() - startTime;
      await repo.createSyncLog({
        accountId,
        trigger,
        status: 'FAILED',
        durationMs,
        apiCalls,
        error: 'Upstream stats service was unavailable',
      });
      await repo.updateAccount(accountId, {
        status: 'ERROR',
        lastError: 'CodeChef stats service was temporarily unreachable',
      });
      return { success: false, error: 'Upstream service unavailable' };
    }

    const existingProfile = await repo.findProfileDataByAccountId(accountId);
    const existingData = (existingProfile as any) || {};

    const finalProfile = profile || existingData.profile || {};
    const finalContests =
      contests?.history && contests.history.length > 0
        ? contests.history.slice(-CODECHEF_LIMITS.MAX_CONTESTS_KEPT)
        : existingData.contests || [];
    const finalHeatmap =
      heatmap && Array.isArray(heatmap.dailyContributions) && heatmap.dailyContributions.length > 0
        ? heatmap
        : existingData.heatmap || heatmap || {};
    const finalTopics =
      stats?.topicAnalysis && stats.topicAnalysis.length > 0
        ? stats.topicAnalysis
        : existingData.topics || [];
    const finalDifficulty =
      stats?.byDifficulty && Object.keys(stats.byDifficulty).length > 0
        ? stats.byDifficulty
        : existingData.difficulty || {};
    const finalBadges =
      badges?.list && badges.list.length > 0
        ? badges.list
        : existingData.badges || [];

    const payloadString = JSON.stringify({
      finalProfile,
      finalContests,
      finalHeatmap,
      finalTopics,
      finalDifficulty,
      finalBadges,
    });
    const currentHash = crypto.createHash('sha256').update(payloadString).digest('hex');
    const previousHash = existingData.profile?._hash;

    if (!previousHash || previousHash !== currentHash) {
      await repo.upsertProfileData(accountId, {
        account: { connect: { id: accountId } },
        profile: { ...finalProfile, _hash: currentHash },
        contests: finalContests,
        heatmap: finalHeatmap,
        topics: finalTopics,
        difficulty: finalDifficulty,
        badges: finalBadges,
      });
    }

    const rating = summary?.currentRating ?? contests?.rating ?? undefined;
    const stars = rating !== undefined ? computeCodeChefStars(rating) : undefined;
    const updatePayload: Record<string, unknown> = {
      status: 'CONNECTED',
      lastSyncedAt: new Date(),
      lastError: failedEndpoints.length > 0 ? `Partial sync (missing: ${failedEndpoints.join(', ')})` : null,
    };
    if (profile?.displayName !== undefined && profile.displayName !== null) updatePayload.displayName = profile.displayName;
    if (profile?.avatar !== undefined && profile.avatar !== null) updatePayload.avatarUrl = profile.avatar;
    if (profile?.country !== undefined && profile.country !== null) updatePayload.country = profile.country;
    if (profile?.institution !== undefined && profile.institution !== null) updatePayload.institution = profile.institution;
    if (rating !== undefined && rating !== null) updatePayload.currentRating = rating;
    if (stars !== undefined) updatePayload.stars = stars;
    const maxRating = summary?.maxRating ?? contests?.maxRating;
    if (maxRating !== undefined && maxRating !== null) updatePayload.maxRating = maxRating;
    if (contests?.globalRanking !== undefined && contests.globalRanking !== null) updatePayload.globalRank = contests.globalRanking;
    if (contests?.topPercentage !== undefined && contests.topPercentage !== null) updatePayload.topPercentage = contests.topPercentage;
    const totalSolved = stats?.totalSolved ?? summary?.totalSolved;
    if (totalSolved !== undefined && totalSolved !== null) updatePayload.totalSolved = totalSolved;
    const totalContests = contests?.count ?? summary?.totalContests;
    if (totalContests !== undefined && totalContests !== null) updatePayload.totalContests = totalContests;
    const totalActiveDays = heatmap?.totalActiveDays ?? summary?.totalActiveDays;
    if (totalActiveDays !== undefined && totalActiveDays !== null) updatePayload.totalActiveDays = totalActiveDays;
    if (heatmap?.currentStreak !== undefined && heatmap.currentStreak !== null) updatePayload.currentStreak = heatmap.currentStreak;
    if (heatmap?.longestStreak !== undefined && heatmap.longestStreak !== null) updatePayload.longestStreak = heatmap.longestStreak;
    const badgesCount = summary?.badgesCount ?? badges?.count;
    if (badgesCount !== undefined && badgesCount !== null) updatePayload.badgesCount = badgesCount;

    await repo.updateAccount(accountId, updatePayload as any);

    const durationMs = Date.now() - startTime;
    await repo.createSyncLog({
      accountId,
      trigger,
      status: 'SUCCESS',
      durationMs,
      apiCalls,
    });

    return { success: true };
  } catch (err: any) {
    const durationMs = Date.now() - startTime;
    logger.error(`[CodeChefSyncService] Sync failed for account ${accountId}:`, { err });
    await repo.createSyncLog({
      accountId,
      trigger,
      status: 'FAILED',
      durationMs,
      apiCalls,
      error: err.message || 'Unknown sync error',
    });
    await repo.updateAccount(accountId, {
      status: 'ERROR',
      lastError: 'Sync error occurred while contacting CodeChef',
    });
    return { success: false, error: err.message };
  }
}
