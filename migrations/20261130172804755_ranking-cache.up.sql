-- Cached applicant rankings per job (M3 Task 5C, #118). input_hash covers the
-- job text and every application's resume, so a new applicant misses the cache.
CREATE TABLE ranking_cache (
  job_id      uuid NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  company_id  uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  input_hash  text NOT NULL,
  method      text NOT NULL CHECK (method IN ('llm', 'similarity')),
  result      jsonb NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz,
  PRIMARY KEY (job_id, input_hash)
);
