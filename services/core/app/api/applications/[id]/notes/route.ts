import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";
import { listApplicationNotes } from "../../../../../../../src/modules/candidates/index";

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");
  const url = new URL(request.url);
  const limit = Math.min(Number(url.searchParams.get("limit") ?? DEFAULT_LIMIT) || DEFAULT_LIMIT, MAX_LIMIT);
  const offset = Number(url.searchParams.get("offset") ?? 0) || 0;

  const notFound = NextResponse.json(
    { error: { code: "NOT_FOUND", message: "application not found" } },
    { status: 404 },
  );
  // A malformed id would fail Postgres's uuid cast and turn into a 500.
  if (!UUID_REGEX.test(id)) {
    return notFound;
  }

  const notes = await listApplicationNotes(companyId, id, limit, offset);
  if (notes === null) {
    return notFound;
  }
  return NextResponse.json(notes);
}

interface CreateNoteBody {
  body?: unknown;
}

export async function POST(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");
  const authorId = request.headers.get("x-auth-sub");
  const requestBody = (await request.json().catch(() => ({}))) as CreateNoteBody;
  const { body } = requestBody;

  if (typeof body !== "string" || body.length === 0) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "body is required" } },
      { status: 400 },
    );
  }

  const result = await pool.query(
    `INSERT INTO notes (company_id, application_id, author_id, body)
     VALUES ($1, $2, $3, $4)
     RETURNING id, application_id, author_id, body, created_at`,
    [companyId, id, authorId, body],
  );
  return NextResponse.json(result.rows[0], { status: 201 });
}
