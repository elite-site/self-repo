-- Drop redundant left-prefix indexes covered by wider composite/unique indexes.
-- Matches the repository convention established in 20261017192000_drop_redundant_left_prefix_indexes.
-- All statements are IF EXISTS index drops only (zero data loss, no table rewrite).

-- Achievement: (status) is a strict left prefix of (status, createdAt)
DROP INDEX IF EXISTS "Achievement_status_idx";

-- Project: (status) is a strict left prefix of (status, createdAt)
DROP INDEX IF EXISTS "Project_status_idx";

-- Event: (status) is a strict left prefix of (status, registrationEnd)
DROP INDEX IF EXISTS "Event_status_idx";

-- GithubStudentSkill: (studentId) is a strict left prefix of unique (studentId, skillId)
DROP INDEX IF EXISTS "GithubStudentSkill_studentId_idx";

-- ResumeDraft: (studentId) is a strict left prefix of unique (studentId, step)
DROP INDEX IF EXISTS "ResumeDraft_studentId_idx";

-- Submission: (eventId, rollNo) is a strict left prefix of unique (eventId, rollNo, year, branch, section)
DROP INDEX IF EXISTS "Submission_eventId_rollNo_idx";
