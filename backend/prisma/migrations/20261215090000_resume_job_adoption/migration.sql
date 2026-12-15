-- Add adoption/discard lifecycle for generated resume jobs (additive).

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname = 'ResumeJobStatus' AND e.enumlabel = 'DISCARDED'
  ) THEN
    ALTER TYPE "ResumeJobStatus" ADD VALUE 'DISCARDED';
  END IF;
END $$;

ALTER TABLE "ResumeJob" ADD COLUMN IF NOT EXISTS "adoptedAt" timestamp(3);
ALTER TABLE "ResumeJob" ADD COLUMN IF NOT EXISTS "discardedAt" timestamp(3);

CREATE INDEX IF NOT EXISTS "ResumeJob_adoptedAt_idx" ON "ResumeJob"("adoptedAt");
CREATE INDEX IF NOT EXISTS "ResumeJob_discardedAt_idx" ON "ResumeJob"("discardedAt");
