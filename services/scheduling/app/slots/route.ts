import { NextResponse } from "next/server";
import { listSlotsForJob } from "../../../../src/modules/scheduling/index";

export async function GET(request: Request): Promise<NextResponse> {
  const jobId = new URL(request.url).searchParams.get("job_id");

  return NextResponse.json(await listSlotsForJob(jobId));
}
