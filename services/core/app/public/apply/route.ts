import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";
import { requireCandidate } from "../../../src/lib/candidate-auth";
import { MAX_RESUME_BYTES, extractResumeText } from "../../../src/lib/pdf-text";

interface PublicApplyBody {
  job_id?: unknown;
  name?: unknown;
  email?: unknown;
  resume_text?: unknown;
}

// Limits for the anonymous JSON apply, which needs no sign-in.
const MAX_NAME_LENGTH = 200;
const MAX_EMAIL_LENGTH = 254;
const MAX_RESUME_TEXT_LENGTH = 200_000;
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validation(message: string, status = 400): NextResponse {
  return NextResponse.json({ error: { code: "VALIDATION", message } }, { status });
}

// A signed-in candidate applies with a PDF resume (multipart/form-data: job_id
// and resume). The name and email come from the candidate's account.
async function applyWithPdf(request: Request): Promise<NextResponse> {
  const auth = await requireCandidate(request);
  if ("response" in auth) return auth.response;

  const declaredBytes = Number(request.headers.get("content-length") ?? 0);
  if (declaredBytes > MAX_RESUME_BYTES + 64 * 1024) {
    return validation("the resume must be 4 MB or smaller", 413);
  }

  const form = await request.formData().catch(() => null);
  if (!form) return validation("send job_id and resume as a multipart form");

  const jobId = form.get("job_id");
  const resume = form.get("resume");
  if (typeof jobId !== "string" || !UUID_REGEX.test(jobId)) {
    return validation("job_id is required");
  }
  if (typeof resume === "string" || resume === null) {
    return validation("attach your resume as a PDF file");
  }

  const extracted = await extractResumeText(new Uint8Array(await resume.arrayBuffer()));
  if (!extracted.ok) return validation(extracted.message);

  const job = await pool.query<{ company_id: string; status: string }>(
    "SELECT company_id, status FROM jobs WHERE id = $1",
    [jobId],
  );
  if (!job.rows[0]) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "job not found" } },
      { status: 404 },
    );
  }
  if (job.rows[0].status !== "open") {
    return NextResponse.json(
      { error: { code: "CONFLICT", message: "this job is closed" } },
      { status: 409 },
    );
  }
  const companyId = job.rows[0].company_id;

  const account = await pool.query<{ name: string; email: string }>(
    "SELECT name, email FROM candidate_accounts WHERE id = $1",
    [auth.candidate.id],
  );
  if (!account.rows[0]) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "sign in as a candidate to apply" } },
      { status: 401 },
    );
  }
  const { name, email } = account.rows[0];

  // One application per account and job. The unique index on
  // (job_id, candidate_account_id) enforces it, so two requests sent at the
  // same time cannot both get in, and an unverified email cannot block anyone.
  // The candidate row and the application are saved together or not at all.
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const candidate = await client.query<{ id: string }>(
      `INSERT INTO candidates (company_id, name, email, resume_text)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [companyId, name, email, extracted.text],
    );
    const application = await client.query(
      `INSERT INTO applications (company_id, candidate_id, job_id, candidate_account_id)
       VALUES ($1, $2, $3, $4)
       RETURNING id, candidate_id, job_id, stage, created_at, updated_at`,
      [companyId, candidate.rows[0].id, jobId, auth.candidate.id],
    );
    await client.query("COMMIT");
    return NextResponse.json(application.rows[0], { status: 201 });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    if ((error as { code?: string }).code === "23505") {
      return NextResponse.json(
        { error: { code: "CONFLICT", message: "you already applied to this job" } },
        { status: 409 },
      );
    }
    throw error;
  } finally {
    client.release();
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  if ((request.headers.get("content-type") ?? "").startsWith("multipart/form-data")) {
    return applyWithPdf(request);
  }

  const body = (await request.json().catch(() => ({}))) as PublicApplyBody;
  const { job_id, name, email, resume_text } = body;

  if (
    typeof job_id !== "string" ||
    job_id.length === 0 ||
    typeof name !== "string" ||
    name.length === 0 ||
    typeof email !== "string" ||
    email.length === 0
  ) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "job_id, name, and email are required" } },
      { status: 400 },
    );
  }

  if (name.length > MAX_NAME_LENGTH) {
    return validation(`name must be at most ${MAX_NAME_LENGTH} characters`);
  }
  if (email.length > MAX_EMAIL_LENGTH || !EMAIL_SHAPE.test(email)) {
    return validation(`email must be a valid address of at most ${MAX_EMAIL_LENGTH} characters`);
  }
  if (typeof resume_text === "string" && resume_text.length > MAX_RESUME_TEXT_LENGTH) {
    return validation(`resume_text must be at most ${MAX_RESUME_TEXT_LENGTH} characters`);
  }

  const job = await pool.query<{ id: string; company_id: string; status: string }>(
    "SELECT id, company_id, status FROM jobs WHERE id = $1",
    [job_id],
  );
  const companyId = job.rows[0]?.company_id;

  if (!companyId) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "job not found" } },
      { status: 404 },
    );
  }
  // Same rule as the PDF path: a closed job takes no applications.
  if (job.rows[0].status !== "open") {
    return NextResponse.json(
      { error: { code: "CONFLICT", message: "this job is closed" } },
      { status: 409 },
    );
  }

  const candidate = await pool.query<{ id: string }>(
    `INSERT INTO candidates (company_id, name, email, resume_text)
     VALUES ($1, $2, $3, COALESCE($4, ''))
     RETURNING id`,
    [companyId, name, email, typeof resume_text === "string" ? resume_text : null],
  );

  const application = await pool.query(
    `INSERT INTO applications (company_id, candidate_id, job_id)
     VALUES ($1, $2, $3)
     RETURNING id, candidate_id, job_id, stage, created_at, updated_at`,
    [companyId, candidate.rows[0].id, job_id],
  );

  return NextResponse.json(application.rows[0], { status: 201 });
}
