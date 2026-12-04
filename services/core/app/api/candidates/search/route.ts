import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";

export async function GET(request: Request): Promise<NextResponse> {
  const companyId = request.headers.get("x-auth-company-id");
  const q = new URL(request.url).searchParams.get("q") ?? "";

  // Escape \, % and _ before wrapping with LIKE wildcards so special chars match literally
  const escapedQ = q.replace(/[\\%_]/g, "\\$&");
  const pattern = `%${escapedQ}%`;

  const result = await pool.query(
    `SELECT id, name, email, resume_uri, created_at FROM candidates
     WHERE company_id = $1
       AND (name ILIKE $2 OR email ILIKE $2 OR resume_text ILIKE $2)
     ORDER BY created_at LIMIT 50`,
    [companyId, pattern],
  );
  return NextResponse.json(result.rows);
}
