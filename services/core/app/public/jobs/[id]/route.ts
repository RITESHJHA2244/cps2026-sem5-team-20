import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface RouteParams {
  params: Promise<{ id: string }>;
}

// Public, no token: lets the apply page show a job to someone who is not
// signed in. It exposes only what a job ad shows: title, description, status.
export async function GET(_request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;

  const notFound = NextResponse.json(
    { error: { code: "NOT_FOUND", message: "job not found" } },
    { status: 404 },
  );
  // A malformed id would fail Postgres's uuid cast and turn into a 500.
  if (!UUID_REGEX.test(id)) {
    return notFound;
  }

  const result = await pool.query(
    "SELECT id, title, description, status FROM jobs WHERE id = $1",
    [id],
  );
  const job = result.rows[0];
  if (!job) {
    return notFound;
  }
  return NextResponse.json(job);
}
