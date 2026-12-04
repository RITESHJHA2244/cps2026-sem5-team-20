CREATE TABLE feature_flags (
  name varchar(255) PRIMARY KEY,
  value boolean NOT NULL DEFAULT false
);

INSERT INTO feature_flags (name, value) VALUES ('candidate_notes', true);

