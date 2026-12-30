-- Raised on every password change, which ends sessions issued before it.
ALTER TABLE "User" ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0;

-- Marks showcase accounts so the site can label their content as examples.
ALTER TABLE "User" ADD COLUMN "demo" BOOLEAN NOT NULL DEFAULT false;
UPDATE "User" SET "demo" = true WHERE email LIKE '%@village.loco.rw' OR email LIKE '%@demo.loco.rw';

-- Duplicates of the unique indexes on the same columns.
DROP INDEX IF EXISTS "User_email_idx";
DROP INDEX IF EXISTS "JobApplication_jobId_idx";
