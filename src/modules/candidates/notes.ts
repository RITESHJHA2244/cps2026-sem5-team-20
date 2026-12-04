import { pool } from "@cps-template/shared";

export interface ApplicationNote {
  id: string;
  application_id: string;
  author_id: string;
  author_email: string;
  body: string;
  created_at: string;
}

// Returns null when the application does not exist or belongs to another
// company, so the caller can answer 404 without revealing which it was.
export async function listApplicationNotes(
  companyId: string | null,
  applicationId: string,
  limit: number,
  offset: number,
): Promise<ApplicationNote[] | null> {
  const application = await pool.query(
    "SELECT 1 FROM applications WHERE id = $1 AND company_id = $2",
    [applicationId, companyId],
  );
  if (application.rowCount === 0) {
    return null;
  }

  const result = await pool.query<ApplicationNote>(
    `SELECT n.id, n.application_id, n.author_id, u.email AS author_email, n.body, n.created_at
     FROM notes n
     JOIN users u ON u.id = n.author_id
     WHERE n.application_id = $1 AND n.company_id = $2
     ORDER BY n.created_at DESC, n.id DESC
     LIMIT $3 OFFSET $4`,
    [applicationId, companyId, limit, offset],
  );
  return result.rows;
}
