-- Candidate sign-up and login. A candidate account is separate from `users`,
-- because a user always belongs to one company and a candidate can apply to
-- jobs at any company.
CREATE TABLE candidate_accounts (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name           text NOT NULL,
  email          text NOT NULL,
  password_hash  text NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_candidate_accounts_email ON candidate_accounts (lower(email));
