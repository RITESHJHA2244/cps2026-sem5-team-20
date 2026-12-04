import { pool } from "@cps-template/shared";

export interface CandidateSummary {
  id: string;
  name: string;
  email: string;
  resume_uri: string | null;
  created_at: string;
}

export async function listCandidates(
  companyId: string | null,
  limit: number,
  offset: number,
): Promise<CandidateSummary[]> {
  const result = await pool.query<CandidateSummary>(
    "SELECT id, name, email, resume_uri, created_at FROM candidates WHERE company_id = $1 ORDER BY created_at LIMIT $2 OFFSET $3",
    [companyId, limit, offset],
  );
  return result.rows;
}

export async function createCandidate(
  companyId: string | null,
  name: string,
  email: string,
  resumeText: string | null,
): Promise<CandidateSummary> {
  const result = await pool.query<CandidateSummary>(
    `INSERT INTO candidates (company_id, name, email, resume_text)
     VALUES ($1, $2, $3, COALESCE($4, ''))
     RETURNING id, name, email, resume_uri, created_at`,
    [companyId, name, email, resumeText],
  );
  return result.rows[0];
}
