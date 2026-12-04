-- Links an application to the candidate account that sent it, so the
-- "already applied" rule follows the account and not an unverified email.
-- Older applications and recruiter-made ones have no account (NULL), and
-- Postgres lets any number of NULLs share a unique index.
ALTER TABLE applications
  ADD COLUMN candidate_account_id uuid REFERENCES candidate_accounts(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX idx_applications_job_account
  ON applications (job_id, candidate_account_id);
