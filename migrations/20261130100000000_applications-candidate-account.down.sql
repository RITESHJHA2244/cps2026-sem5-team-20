DROP INDEX IF EXISTS idx_applications_job_account;
ALTER TABLE applications DROP COLUMN IF EXISTS candidate_account_id;
