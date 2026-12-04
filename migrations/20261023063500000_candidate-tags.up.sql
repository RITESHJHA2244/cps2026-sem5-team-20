CREATE TABLE candidate_tags (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id    uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  candidate_id  uuid NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
  tag           varchar(30) NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (candidate_id, tag)
);

CREATE INDEX idx_candidate_tags_candidate ON candidate_tags(candidate_id);
CREATE INDEX idx_candidate_tags_company   ON candidate_tags(company_id);
