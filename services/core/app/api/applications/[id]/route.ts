import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";
import { getApplication } from "../../../../../../src/modules/candidates/index";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");

  const notFound = NextResponse.json(
    { error: { code: "NOT_FOUND", message: "application not found" } },
    { status: 404 },
  );
  // A malformed id would fail Postgres's uuid cast and turn into a 500.
  if (!UUID_REGEX.test(id)) {
    return notFound;
  }

  const application = await getApplication(companyId, id);
  if (!application) {
    return notFound;
  }
  return NextResponse.json(application);
}

interface PatchBody {
  stage?: unknown;
}

export async function PATCH(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");
  const body = (await request.json().catch(() => ({}))) as PatchBody;
  const { stage } = body;

  if (typeof stage !== "string") {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "stage is required" } },
      { status: 400 },
    );
  }

  const result = await pool.query(
    `UPDATE applications SET stage = $1, updated_at = now()
     WHERE id = $2 AND company_id = $3
     RETURNING id, candidate_id, job_id, stage, created_at, updated_at`,
    [stage, id, companyId],
  );
  const application = result.rows[0];

  if (!application) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "application not found" } },
      { status: 404 },
    );
  }

  return NextResponse.json(application);
}
