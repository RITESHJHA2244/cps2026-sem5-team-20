import { NextResponse } from "next/server";
import {
  bookInterview,
  listInterviewsForApplication,
  listInterviewsForApplications,
} from "../../../../src/modules/scheduling/index";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request): Promise<NextResponse> {
  const searchParams = new URL(request.url).searchParams;
  const applicationIds = searchParams.get("application_ids");

  // One query for a whole page of applications, so callers do not need one request each.
  if (applicationIds !== null) {
    const ids = applicationIds.split(",").filter((id) => id.length > 0);
    if (!ids.every((id) => UUID_REGEX.test(id))) {
      return NextResponse.json(
        { error: { code: "VALIDATION", message: "application_ids must be a comma-separated list of ids" } },
        { status: 400 },
      );
    }
    return NextResponse.json(await listInterviewsForApplications(ids));
  }

  const applicationId = searchParams.get("application_id");

  return NextResponse.json(await listInterviewsForApplication(applicationId));
}

interface CreateInterviewBody {
  application_id?: unknown;
  slot_id?: unknown;
}

export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json().catch(() => ({}))) as CreateInterviewBody;
  const { application_id, slot_id } = body;

  if (typeof application_id !== "string" || typeof slot_id !== "string") {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "application_id and slot_id are required" } },
      { status: 400 },
    );
  }

  const booking = await bookInterview(application_id, slot_id);
  if (!booking.ok && booking.reason === "slot_not_found") {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "slot not found" } },
      { status: 404 },
    );
  }
  if (!booking.ok) {
    return NextResponse.json(
      { error: { code: "CONFLICT", message: "slot is full" } },
      { status: 409 },
    );
  }
  return NextResponse.json(booking.interview, { status: 201 });
}
