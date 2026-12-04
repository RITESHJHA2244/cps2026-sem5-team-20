import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { CORE_URL, NORTHWIND_ADMIN, ACME_ADMIN, login, authHeader, queryDb } from "./helpers.js";
import { makePdf } from "./pdf-fixture.js";

const PASSWORD = "candidate-pass-1";

function newEmail(): string {
  return `cand-${randomUUID()}@example.test`;
}

async function signUp(email = newEmail(), name = "Test Candidate") {
  const response = await request(CORE_URL)
    .post("/public/candidates/signup")
    .send({ name, email, password: PASSWORD });
  return { email, name, response, token: response.body.token as string };
}

describe("candidate sign-up and login", () => {
  it("creates an account and returns a token", async () => {
    const { response, email, name } = await signUp();
    expect(response.status).toBe(201);
    expect(typeof response.body.token).toBe("string");
    expect(response.body.candidate).toMatchObject({ name, email });
    expect(response.body.candidate.password_hash).toBeUndefined();
  });

  it("rejects an email that already has an account with 409", async () => {
    const first = await signUp();
    const again = await request(CORE_URL)
      .post("/public/candidates/signup")
      .send({ name: "Someone Else", email: first.email.toUpperCase(), password: PASSWORD });
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe("CONFLICT");
  });

  it("rejects bad input with a friendly 400, never a 500", async () => {
    for (const body of [
      {},
      { name: "", email: newEmail(), password: PASSWORD },
      { name: "No Email", email: "not-an-email", password: PASSWORD },
      { name: "Short Password", email: newEmail(), password: "short" },
      { name: 42, email: newEmail(), password: PASSWORD },
    ]) {
      const response = await request(CORE_URL).post("/public/candidates/signup").send(body);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION");
    }
  });

  it("logs in with the right password and refuses a wrong one", async () => {
    const { email } = await signUp();
    const ok = await request(CORE_URL).post("/public/candidates/login").send({ email, password: PASSWORD });
    expect(ok.status).toBe(200);
    expect(typeof ok.body.token).toBe("string");

    const wrong = await request(CORE_URL).post("/public/candidates/login").send({ email, password: "wrong-password" });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error.code).toBe("UNAUTHENTICATED");

    const unknown = await request(CORE_URL)
      .post("/public/candidates/login")
      .send({ email: newEmail(), password: PASSWORD });
    expect(unknown.status).toBe(401);
  });

  it("does not let a candidate token open the recruiter API", async () => {
    const { token } = await signUp();
    const response = await request(CORE_URL).get("/api/candidates").set(authHeader(token));
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
  });
});

describe("candidate applies with a PDF resume", () => {
  let recruiterToken: string;
  let openJobId: string;
  let closedJobId: string;

  beforeAll(async () => {
    recruiterToken = await login(NORTHWIND_ADMIN);
    const open = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(recruiterToken))
      .send({ title: "PDF apply open job", description: "Open for candidates." });
    openJobId = open.body.id as string;
    const closed = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(recruiterToken))
      .send({ title: "PDF apply closed job", description: "Closed.", status: "closed" });
    closedJobId = closed.body.id as string;
  });

  function apply(token: string | undefined, jobId: string, file: Buffer | null, filename = "resume.pdf") {
    let call = request(CORE_URL).post("/public/apply");
    if (token) call = call.set(authHeader(token));
    call = call.field("job_id", jobId);
    if (file) call = call.attach("resume", file, { filename, contentType: "application/pdf" });
    return call;
  }

  it("lists only open jobs without a token", async () => {
    const response = await request(CORE_URL).get("/public/jobs?limit=200");
    expect(response.status).toBe(200);
    const ids = (response.body as { id: string }[]).map((job) => job.id);
    expect(ids).toContain(openJobId);
    expect(ids).not.toContain(closedJobId);
    expect(response.body[0]).toHaveProperty("company_name");
  });

  it("stores the text of the PDF and shows the application to the recruiter", async () => {
    const { token, email } = await signUp();
    const resumeText = "Backend engineer with Python and PostgreSQL";
    const response = await apply(token, openJobId, makePdf(resumeText));
    expect(response.status).toBe(201);
    expect(response.body.job_id).toBe(openJobId);
    expect(response.body.stage).toBe("applied");

    const stored = queryDb(`SELECT resume_text FROM candidates WHERE id = '${response.body.candidate_id}'`);
    expect(stored).toContain(resumeText);

    const list = await request(CORE_URL)
      .get(`/api/applications?job_id=${openJobId}&limit=200`)
      .set(authHeader(recruiterToken));
    const mine = (list.body as { candidate_email: string }[]).find((row) => row.candidate_email === email);
    expect(mine).toBeDefined();

    const other = await login(ACME_ADMIN);
    const acmeList = await request(CORE_URL)
      .get(`/api/applications?job_id=${openJobId}&limit=200`)
      .set(authHeader(other));
    expect((acmeList.body as { candidate_email: string }[]).some((row) => row.candidate_email === email)).toBe(false);
  });

  it("asks for a sign-in when there is no candidate token", async () => {
    const response = await apply(undefined, openJobId, makePdf("Anyone"));
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("refuses a recruiter token on the PDF apply", async () => {
    const response = await apply(recruiterToken, openJobId, makePdf("Recruiter"));
    expect(response.status).toBe(401);
  });

  it("rejects a file that is not a PDF, an empty file, a missing file and a text-less PDF", async () => {
    const { token } = await signUp();

    const notPdf = await apply(token, openJobId, Buffer.from("just some text, not a pdf"), "resume.pdf");
    expect(notPdf.status).toBe(400);
    expect(notPdf.body.error.code).toBe("VALIDATION");

    const empty = await apply(token, openJobId, Buffer.alloc(0));
    expect(empty.status).toBe(400);

    const missing = await apply(token, openJobId, null);
    expect(missing.status).toBe(400);

    const noText = await apply(token, openJobId, makePdf(""));
    expect(noText.status).toBe(400);
    expect(noText.body.error.message).toMatch(/no text/i);
  });

  it("rejects a resume over 4 MB with a friendly error", async () => {
    const { token } = await signUp();
    const big = Buffer.concat([makePdf("Big file"), Buffer.alloc(4 * 1024 * 1024 + 10)]);
    const response = await apply(token, openJobId, big);
    expect([400, 413]).toContain(response.status);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("refuses a closed job with 409 and an unknown or malformed job id", async () => {
    const { token } = await signUp();
    const closed = await apply(token, closedJobId, makePdf("Late applicant"));
    expect(closed.status).toBe(409);
    expect(closed.body.error.code).toBe("CONFLICT");

    const unknown = await apply(token, randomUUID(), makePdf("Nobody"));
    expect(unknown.status).toBe(404);

    const malformed = await apply(token, "not-a-uuid", makePdf("Nobody"));
    expect(malformed.status).toBe(400);
  });

  it("does not let the same candidate apply to the same job twice", async () => {
    const { token } = await signUp();
    const first = await apply(token, openJobId, makePdf("First try"));
    expect(first.status).toBe(201);
    const second = await apply(token, openJobId, makePdf("Second try"));
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe("CONFLICT");
  });

  it("does not let an anonymous JSON apply block a real candidate with the same email", async () => {
    const { token, email } = await signUp();
    const anonymous = await request(CORE_URL)
      .post("/public/apply")
      .send({ job_id: openJobId, name: "Someone Else", email, resume_text: "Not the real candidate" });
    expect(anonymous.status).toBe(201);

    const real = await apply(token, openJobId, makePdf("The real candidate"));
    expect(real.status).toBe(201);
  });

  it("lets only one of several simultaneous applies from one account in", async () => {
    const { token } = await signUp();
    const responses = await Promise.all(
      Array.from({ length: 8 }, () => apply(token, openJobId, makePdf("Parallel try"))),
    );
    expect(responses.filter((response) => response.status === 201)).toHaveLength(1);
    expect(responses.filter((response) => response.status === 409)).toHaveLength(7);
  });

  // #130: the old JSON apply needs no sign-in, so it must not be looser than the PDF path.
  function jsonApply(body: Record<string, unknown>) {
    return request(CORE_URL).post("/public/apply").send(body);
  }

  it("refuses an anonymous JSON apply to a closed job with 409", async () => {
    const response = await jsonApply({
      job_id: closedJobId,
      name: "Json Applicant",
      email: newEmail(),
      resume_text: "Plain text resume",
    });
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("CONFLICT");
  });

  it("answers an unknown job on the JSON apply with 404", async () => {
    const response = await jsonApply({
      job_id: randomUUID(),
      name: "Json Applicant",
      email: newEmail(),
      resume_text: "Plain text resume",
    });
    expect(response.status).toBe(404);
  });

  it("refuses an over-long name, a bad or over-long email and an over-long resume on the JSON apply", async () => {
    const good = { job_id: openJobId, name: "Json Applicant", email: newEmail(), resume_text: "Plain text resume" };
    const tooLong = [
      { ...good, name: "n".repeat(201) },
      { ...good, email: `${"e".repeat(250)}@example.test` },
      { ...good, email: "not-an-email" },
      { ...good, resume_text: "r".repeat(200_001) },
    ];
    for (const body of tooLong) {
      const response = await jsonApply(body);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION");
    }
  });

  it("still accepts long values that are within the limits", async () => {
    const response = await jsonApply({
      job_id: openJobId,
      name: "n".repeat(200),
      email: `${"e".repeat(64)}@${"d".repeat(60)}.example.test`,
      resume_text: "r".repeat(200_000),
    });
    expect(response.status).toBe(201);
  });

  it("keeps the old JSON apply working", async () => {
    const response = await request(CORE_URL)
      .post("/public/apply")
      .send({ job_id: openJobId, name: "Json Applicant", email: newEmail(), resume_text: "Plain text resume" });
    expect(response.status).toBe(201);
  });
});
