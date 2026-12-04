import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface RouteParams {
  params: Promise<{ id: string }>;
}

interface PatchBody {
  status?: unknown;
}

export async function PATCH(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");
  const body = (await request.json().catch(() => ({}))) as PatchBody;
  const { status } = body;

  if (status !== "open" && status !== "closed") {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "status must be open or closed" } },
      { status: 400 },
    );
  }

  const notFound = NextResponse.json(
    { error: { code: "NOT_FOUND", message: "job not found" } },
    { status: 404 },
  );
  if (!UUID_REGEX.test(id)) {
    return notFound;
  }

  const result = await pool.query(
    `UPDATE jobs SET status = $1
     WHERE id = $2 AND company_id = $3
     RETURNING id, title, description, status, headcount, created_at`,
    [status, id, companyId],
  );
  if (!result.rows[0]) {
    return notFound;
  }
  return NextResponse.json(result.rows[0]);
}
