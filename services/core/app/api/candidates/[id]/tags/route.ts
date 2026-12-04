import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";

interface RouteParams {
  params: Promise<{ id: string }>;
}

interface CreateTagBody {
  tag?: unknown;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const companyId = request.headers.get("x-auth-company-id");
  if (!companyId) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "missing or invalid token" } },
      { status: 401 },
    );
  }

  const { id } = await params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "candidate not found" } },
      { status: 404 },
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

  const result = await pool.query<{ tag: string }>(
    "SELECT tag FROM candidate_tags WHERE candidate_id = $1 AND company_id = $2 ORDER BY created_at ASC, id ASC",
    [id, companyId],
  );

  return NextResponse.json({
    tags: result.rows.map((row) => row.tag),
  });
}

export async function POST(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const companyId = request.headers.get("x-auth-company-id");
  if (!companyId) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "missing or invalid token" } },
      { status: 401 },
    );
  }

  const { id } = await params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "candidate not found" } },
      { status: 404 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as CreateTagBody;
  const { tag } = body;

  if (typeof tag !== "string" || tag.trim().length === 0 || tag.trim().length > 30) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "tag is required and must be at most 30 characters" } },
      { status: 400 },
    );
  }

  const normalizedTag = tag.trim();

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

  await pool.query(
    `INSERT INTO candidate_tags (company_id, candidate_id, tag)
     VALUES ($1, $2, $3)
     ON CONFLICT (candidate_id, tag) DO NOTHING`,
    [companyId, id, normalizedTag],
  );

  return NextResponse.json({ tag: normalizedTag }, { status: 201 });
}

export async function DELETE(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const companyId = request.headers.get("x-auth-company-id");
  if (!companyId) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "missing or invalid token" } },
      { status: 401 },
    );
  }

  const { id } = await params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "candidate not found" } },
      { status: 404 },
    );
  }

  const url = new URL(request.url);
  let tag = url.searchParams.get("tag");
  if (!tag) {
    const body = (await request.json().catch(() => ({}))) as { tag?: unknown };
    if (typeof body.tag === "string") {
      tag = body.tag;
    }
  }

  if (!tag || tag.trim().length === 0) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "tag is required" } },
      { status: 400 },
    );
  }

  const normalizedTag = tag.trim();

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
    [id, companyId, normalizedTag],
  );

  if (deleteResult.rowCount === 0) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "tag not found" } },
      { status: 404 },
    );
  }

  return new NextResponse(null, { status: 204 });
}
