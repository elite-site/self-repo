-- Audit log search (GET /admin/api/activity-logs?search=) filters five columns
-- with Prisma `contains` (ILIKE '%term%'), which no B-tree index can serve. As
-- the audit table grows, every search degraded into a sequential scan of the
-- whole table, twice (once for the page, once for the total count).
--
-- Same convention as 20261003083000_add_search_indexes: trigram GIN indexes so
-- each branch of the OR'd ILIKE filter is an index scan.

-- pg_trgm is idempotent; already enabled by 20261003083000_add_search_indexes.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS "ActivityLog_action_trgm_idx"
  ON "ActivityLog" USING gin ("action" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "ActivityLog_details_trgm_idx"
  ON "ActivityLog" USING gin ("details" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "ActivityLog_applicantName_trgm_idx"
  ON "ActivityLog" USING gin ("applicantName" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "ActivityLog_userEmail_trgm_idx"
  ON "ActivityLog" USING gin ("userEmail" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "ActivityLog_errorMessage_trgm_idx"
  ON "ActivityLog" USING gin ("errorMessage" gin_trgm_ops);
