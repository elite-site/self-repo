-- Add composite and standalone indexes for GitHub and CodeChef admin/sync queries.
CREATE INDEX IF NOT EXISTS "GithubRepo_studentId_removedFromGithub_isShowcased_idx"
  ON "GithubRepo" ("studentId", "removedFromGithub", "isShowcased");

CREATE INDEX IF NOT EXISTS "GithubRepo_isShowcased_removedFromGithub_idx"
  ON "GithubRepo" ("isShowcased", "removedFromGithub");

CREATE INDEX IF NOT EXISTS "CodeChefAccount_lastSyncedAt_idx"
  ON "CodeChefAccount" ("lastSyncedAt");
