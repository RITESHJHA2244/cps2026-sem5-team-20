import { pool } from "@cps-template/shared";

export interface ApplicationDetail {
  id: string;
  stage: string;
  created_at: string;
  updated_at: string;
  candidate: { id: string; name: string; email: string };
  job: { id: string; title: string };
}

interface ApplicationDetailRow {
  id: string;
  stage: string;
  created_at: string;
  updated_at: string;
  candidate_id: string;
  candidate_name: string;
  candidate_email: string;
  job_id: string;
  job_title: string;
}

// Returns null when the application does not exist or belongs to another
// company, so the caller can answer 404 without revealing which it was.
export async function getApplication(
  companyId: string | null,
  applicationId: string,
): Promise<ApplicationDetail | null> {
  const result = await pool.query<ApplicationDetailRow>(
    `SELECT a.id, a.stage, a.created_at, a.updated_at,
            c.id AS candidate_id, c.name AS candidate_name, c.email AS candidate_email,
            j.id AS job_id, j.title AS job_title
     FROM applications a
     JOIN candidates c ON c.id = a.candidate_id AND c.company_id = a.company_id
     JOIN jobs j ON j.id = a.job_id AND j.company_id = a.company_id
     WHERE a.id = $1 AND a.company_id = $2`,
    [applicationId, companyId],
  );
  const row = result.rows[0];
  if (!row) {
    return null;
  }
  return {
    id: row.id,
    stage: row.stage,
    created_at: row.created_at,
    updated_at: row.updated_at,
    candidate: { id: row.candidate_id, name: row.candidate_name, email: row.candidate_email },
    job: { id: row.job_id, title: row.job_title },
  };
}
