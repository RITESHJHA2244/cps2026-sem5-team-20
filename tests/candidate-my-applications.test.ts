import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { CORE_URL, NORTHWIND_ADMIN, ACME_ADMIN, login, authHeader } from "./helpers.js";
import { makePdf } from "./pdf-fixture.js";

const PASSWORD = "candidate-pass-1";

async function signUp(name: string): Promise<string> {
  const response = await request(CORE_URL)
    .post("/public/candidates/signup")
    .send({ name, email: `my-apps-${randomUUID()}@example.test`, password: PASSWORD });
  expect(response.status).toBe(201);
  return response.body.token as string;
}

async function createJob(token: string, title: string): Promise<string> {
  const response = await request(CORE_URL)
    .post("/api/jobs")
    .set(authHeader(token))
    .send({ title, description: "Job for the My applications tests." });
  expect(response.status).toBe(201);
  return response.body.id as string;
}

async function applyTo(token: string, jobId: string): Promise<void> {
  const response = await request(CORE_URL)
    .post("/public/apply")
    .set(authHeader(token))
    .field("job_id", jobId)
    .attach("resume", makePdf("Backend engineer with Postgres and TypeScript experience."), {
      filename: "resume.pdf",
      contentType: "application/pdf",
    });
  expect(response.status).toBe(201);
}

describe("candidate's own applications (My applications)", () => {
  let alice: string;
  let bob: string;
  let northwindJob: string;
  let acmeJob: string;

  beforeAll(async () => {
    northwindJob = await createJob(await login(NORTHWIND_ADMIN), `My apps Northwind ${randomUUID()}`);
    acmeJob = await createJob(await login(ACME_ADMIN), `My apps Acme ${randomUUID()}`);
    alice = await signUp("Alice MyApps");
    bob = await signUp("Bob MyApps");
    await applyTo(alice, northwindJob);
    await applyTo(alice, acmeJob);
    await applyTo(bob, northwindJob);
  });

  it("needs a candidate sign-in", async () => {
    const response = await request(CORE_URL).get("/public/candidates/applications");
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("lists only the signed-in candidate's applications, across companies", async () => {
    const response = await request(CORE_URL).get("/public/candidates/applications").set(authHeader(alice));
    expect(response.status).toBe(200);
    const jobIds = (response.body as Array<{ job_id: string }>).map((row) => row.job_id).sort();
    expect(jobIds).toEqual([northwindJob, acmeJob].sort());
    for (const row of response.body as Array<Record<string, unknown>>) {
      expect(row.stage).toBe("applied");
      expect(typeof row.job_title).toBe("string");
      expect(typeof row.company_name).toBe("string");
    }

    const other = await request(CORE_URL).get("/public/candidates/applications").set(authHeader(bob));
    expect((other.body as Array<{ job_id: string }>).map((row) => row.job_id)).toEqual([northwindJob]);
  });

  it("pages with limit and offset", async () => {
    const first = await request(CORE_URL).get("/public/candidates/applications?limit=1").set(authHeader(alice));
    const second = await request(CORE_URL)
      .get("/public/candidates/applications?limit=1&offset=1")
      .set(authHeader(alice));
    expect(first.body).toHaveLength(1);
    expect(second.body).toHaveLength(1);
    expect(first.body[0].id).not.toBe(second.body[0].id);
  });

  it("does not accept a recruiter token", async () => {
    const response = await request(CORE_URL)
      .get("/public/candidates/applications")
      .set(authHeader(await login(NORTHWIND_ADMIN)));
    expect(response.status).toBe(401);
  });
});

describe("GET /api/jobs?q= (server-side job search)", () => {
  it("finds the company's jobs by title, escapes wildcards, and never shows another company's jobs", async () => {
    const northwind = await login(NORTHWIND_ADMIN);
    const acme = await login(ACME_ADMIN);
    const marker = `Zebra${randomUUID().slice(0, 8)}`;
    const ownId = await createJob(northwind, `${marker} Search Engineer`);
    await createJob(acme, `${marker} Acme Only`);

    const found = await request(CORE_URL)
      .get(`/api/jobs?q=${encodeURIComponent(marker.toLowerCase())}&status=open`)
      .set(authHeader(northwind));
    expect(found.status).toBe(200);
    const rows = (Array.isArray(found.body) ? found.body : found.body.data) as Array<{ id: string }>;
    expect(rows.map((row) => row.id)).toEqual([ownId]);

    const wildcard = await request(CORE_URL).get("/api/jobs?q=%25%25%25").set(authHeader(northwind));
    expect(wildcard.status).toBe(200);
    const wildRows = (Array.isArray(wildcard.body) ? wildcard.body : wildcard.body.data) as unknown[];
    expect(wildRows).toHaveLength(0);
  });
});
