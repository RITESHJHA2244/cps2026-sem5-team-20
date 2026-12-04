import { NextResponse } from "next/server";
import { listRankedApplicants } from "../../../../../../../src/modules/applicants/index";

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface RouteParams {
  params: Promise<{ id: string }>;
}

function parseCount(value: string | null, fallback: number): number | null {
  if (value === null || value === "") {
    return fallback;
  }
  return /^\d+$/.test(value) ? Number(value) : null;
}

// The top applicants of one job, best match first. `limit` is how many to return (N),
// `offset` skips the best ones, like every other list in the API.
export async function GET(request: Request, { params }: RouteParams): Promise<NextResponse> {
  const { id } = await params;
  const companyId = request.headers.get("x-auth-company-id");
  const searchParams = new URL(request.url).searchParams;

  const limit = parseCount(searchParams.get("limit"), DEFAULT_LIMIT);
  const offset = parseCount(searchParams.get("offset"), 0);
  if (limit === null || offset === null || limit < 1) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "limit must be a positive whole number and offset a whole number" } },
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

  const ranking = await listRankedApplicants(companyId, id, Math.min(limit, MAX_LIMIT), offset);
  if (ranking === null) {
    return notFound;
  }

  return NextResponse.json(
    ranking.map((item) => ({
      rank: item.rank,
      application_id: item.applicationId,
      candidate_id: item.candidateId,
      name: item.name,
      email: item.email,
      stage: item.stage,
      score: item.score,
      reason: item.reason,
      quote: item.quote,
      method: item.method,
    })),
  );
}
