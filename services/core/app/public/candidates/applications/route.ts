import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";
import { requireCandidate } from "../../../../src/lib/candidate-auth";

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

interface CandidateApplicationRow {
  id: string;
  job_id: string;
  job_title: string;
  company_name: string;
  job_status: string;
  stage: string;
  created_at: string;
  updated_at: string;
}

// Lists the signed-in candidate's own applications across all companies.
// Only rows linked to this candidate account are returned (?limit=&offset=).
//
// Tenant rule (docs/ARCHITECTURE.md): recruiter routes filter on the caller's
// company_id. The caller here is a candidate account, which belongs to no
// company, so the caller's identity is candidate_account_id instead: the token
// proves it, and the WHERE below returns only that account's own applications.
// Recruiter tokens are refused by requireCandidate (tested). No other
// applicant's data, notes or scores are returned.
export async function GET(request: Request): Promise<NextResponse> {
  const auth = await requireCandidate(request);
  if ("response" in auth) return auth.response;

  const url = new URL(request.url);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? DEFAULT_LIMIT) || DEFAULT_LIMIT, 1), MAX_LIMIT);
  const offset = Math.max(Number(url.searchParams.get("offset") ?? 0) || 0, 0);

  const result = await pool.query<CandidateApplicationRow>(
    `SELECT a.id,
            a.job_id,
            j.title AS job_title,
            c.name AS company_name,
            j.status AS job_status,
            a.stage,
            a.created_at,
            a.updated_at
     FROM applications a
     JOIN jobs j ON j.id = a.job_id
     JOIN companies c ON c.id = j.company_id
     WHERE a.candidate_account_id = $1
     ORDER BY a.created_at DESC, a.id DESC
     LIMIT $2 OFFSET $3`,
    [auth.candidate.id, limit, offset],
  );

  return NextResponse.json(result.rows);
}
