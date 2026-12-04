import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";

interface RouteParams {
  params: Promise<{ id: string; tag: string }>;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function DELETE(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const companyId = request.headers.get("x-auth-company-id");
  if (!companyId) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "missing or invalid token" } },
      { status: 401 },
    );
  }

  const { id, tag } = await params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "candidate not found" } },
      { status: 404 },
    );
  }

  let decodedTag: string;
  try {
    decodedTag = decodeURIComponent(tag).trim();
  } catch {
    decodedTag = tag.trim();
  }

  if (decodedTag.length === 0) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "tag is required" } },
      { status: 400 },
    );
  }

  const candidateResult = await pool.query(
    "SELECT id FROM candidates WHERE id = $1 AND company_id = $2",
    [id, companyId],
  );
  if (candidateResult.rows.length === 0) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "candidate not found" } },
      { status: 404 },
    );
  }

  const deleteResult = await pool.query(
    "DELETE FROM candidate_tags WHERE candidate_id = $1 AND company_id = $2 AND tag = $3 RETURNING id",
    [id, companyId, decodedTag],
  );

  if (deleteResult.rowCount === 0) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "tag not found" } },
      { status: 404 },
    );
  }

  return new NextResponse(null, { status: 204 });
}
