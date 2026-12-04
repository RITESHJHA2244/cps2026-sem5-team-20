import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";
import { listInterviewsForApplications, type Interview } from "../../../../../src/modules/scheduling/index";

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface ApplicationRow {
  id: string;
  candidate_id: string;
  job_id: string;
  stage: string;
  candidate_name: string;
  candidate_email: string;
  created_at: string;
  updated_at: string;
  interviews?: unknown[];
}

export async function GET(request: Request): Promise<NextResponse> {
  const companyId = request.headers.get("x-auth-company-id");
  const url = new URL(request.url);
  const stage = url.searchParams.get("stage");
  const jobId = url.searchParams.get("job_id");
  const include = url.searchParams.get("include");
  const limit = Math.min(Number(url.searchParams.get("limit") ?? DEFAULT_LIMIT) || DEFAULT_LIMIT, MAX_LIMIT);
  const offset = Number(url.searchParams.get("offset") ?? 0) || 0;

  if (jobId !== null && !UUID_PATTERN.test(jobId)) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "job_id must be a valid UUID" } },
      { status: 400 },
    );
  }

  const params: unknown[] = [companyId];
  let where = "a.company_id = $1";
  if (stage) {
    params.push(stage);
    where += ` AND a.stage = $${params.length}`;
  }
  if (jobId !== null) {
    params.push(jobId);
    where += ` AND a.job_id = $${params.length}`;
  }
  params.push(limit, offset);
  const limitIndex = params.length - 1;
  const offsetIndex = params.length;

  const result = await pool.query<ApplicationRow>(
    `SELECT a.id, a.candidate_id, c.name AS candidate_name, c.email AS candidate_email,
            a.job_id, a.stage, a.created_at, a.updated_at
     FROM applications a
     JOIN candidates c ON c.id = a.candidate_id AND c.company_id = a.company_id
     WHERE ${where} ORDER BY a.created_at, a.id LIMIT $${limitIndex} OFFSET $${offsetIndex}`,
    params,
  );
  const applications = result.rows;

  if (include === "interviews") {
    const interviewsByApplication = new Map<string, Interview[]>();
    const interviews = await listInterviewsForApplications(applications.map((application) => application.id));
    for (const interview of interviews) {
      const list = interviewsByApplication.get(interview.application_id) ?? [];
      list.push(interview);
      interviewsByApplication.set(interview.application_id, list);
    }
    for (const application of applications) {
      application.interviews = interviewsByApplication.get(application.id) ?? [];
    }
  }

  return NextResponse.json(applications);
}
