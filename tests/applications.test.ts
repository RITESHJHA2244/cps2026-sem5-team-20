import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { CORE_URL, NORTHWIND_ADMIN, ACME_ADMIN, login, authHeader } from "./helpers.js";

describe("applications", () => {
  let token: string;
  let sampleApplicationId: string;

  beforeAll(async () => {
    token = await login(NORTHWIND_ADMIN);
    const list = await request(CORE_URL).get("/api/applications?limit=1").set(authHeader(token));
    sampleApplicationId = list.body[0].id as string;
  });

  it("lists applications for the authenticated company", async () => {
    const response = await request(CORE_URL).get("/api/applications").set(authHeader(token));
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
  });

  it("respects the limit parameter", async () => {
    const response = await request(CORE_URL).get("/api/applications?limit=4").set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body.length).toBeLessThanOrEqual(4);
  });

  it("filters by stage", async () => {
    const response = await request(CORE_URL)
      .get("/api/applications?stage=applied&limit=20")
      .set(authHeader(token));
    expect(response.status).toBe(200);
    for (const application of response.body as { stage: string }[]) {
      expect(application.stage).toBe("applied");
    }
  });

  it("filters by stage and limit together", async () => {
    const response = await request(CORE_URL)
      .get("/api/applications?stage=applied&limit=3")
      .set(authHeader(token));
    expect(response.body.length).toBeLessThanOrEqual(3);
    for (const application of response.body as { stage: string }[]) {
      expect(application.stage).toBe("applied");
    }
  });

  it("adds candidate_name and candidate_email to each row", async () => {
    const response = await request(CORE_URL).get("/api/applications?limit=5").set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body.length).toBeGreaterThan(0);
    for (const application of response.body as { candidate_name: string; candidate_email: string }[]) {
      expect(typeof application.candidate_name).toBe("string");
      expect(application.candidate_name.length).toBeGreaterThan(0);
      expect(application.candidate_email).toContain("@");
    }
  });

  it("filters by job_id", async () => {
    const jobId = (await request(CORE_URL).get("/api/applications?limit=1").set(authHeader(token)))
      .body[0].job_id as string;
    const response = await request(CORE_URL)
      .get(`/api/applications?job_id=${jobId}&limit=200`)
      .set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body.length).toBeGreaterThan(0);
    for (const application of response.body as { job_id: string }[]) {
      expect(application.job_id).toBe(jobId);
    }
  });

  it("combines job_id with stage, limit and include=interviews", async () => {
    const jobId = (await request(CORE_URL).get("/api/applications?limit=1").set(authHeader(token)))
      .body[0].job_id as string;
    const response = await request(CORE_URL)
      .get(`/api/applications?job_id=${jobId}&include=interviews&limit=2`)
      .set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body.length).toBeLessThanOrEqual(2);
    for (const application of response.body as {
      job_id: string;
      candidate_name: string;
      interviews: unknown[];
    }[]) {
      expect(application.job_id).toBe(jobId);
      expect(typeof application.candidate_name).toBe("string");
      expect(Array.isArray(application.interviews)).toBe(true);
    }
  });

  it("returns an empty list for a job_id with no applications", async () => {
    const response = await request(CORE_URL)
      .get(`/api/applications?job_id=${randomUUID()}`)
      .set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("rejects a job_id that is not a UUID", async () => {
    const response = await request(CORE_URL).get("/api/applications?job_id=abc").set(authHeader(token));
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("does not return another company's applications for its job_id", async () => {
    const acmeToken = await login(ACME_ADMIN);
    const acmeJobId = (await request(CORE_URL).get("/api/applications?limit=1").set(authHeader(acmeToken)))
      .body[0].job_id as string;
    const response = await request(CORE_URL)
      .get(`/api/applications?job_id=${acmeJobId}`)
      .set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("updates the stage of an application", async () => {
    const response = await request(CORE_URL)
      .patch(`/api/applications/${sampleApplicationId}`)
      .set(authHeader(token))
      .send({ stage: "screening" });
    expect(response.status).toBe(200);
    expect(response.body.stage).toBe("screening");
  });

  it("rejects a stage transition without a stage", async () => {
    const response = await request(CORE_URL)
      .patch(`/api/applications/${sampleApplicationId}`)
      .set(authHeader(token))
      .send({});
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("returns not found for an unknown application id", async () => {
    const response = await request(CORE_URL)
      .patch(`/api/applications/${randomUUID()}`)
      .set(authHeader(token))
      .send({ stage: "screening" });
    expect(response.status).toBe(404);
  });

  // Core fetches interviews from svc-scheduling, so this only passes when core,
  // running in Docker Compose, can reach scheduling over the compose network.
  it("includes each application's interviews when asked", async () => {
    const response = await request(CORE_URL)
      .get("/api/applications?include=interviews&limit=20")
      .set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body.length).toBeGreaterThan(0);
    for (const application of response.body as { id: string; interviews: { application_id: string }[] }[]) {
      expect(Array.isArray(application.interviews)).toBe(true);
      for (const interview of application.interviews) {
        expect(interview.application_id).toBe(application.id);
      }
    }
  });

  // M2-R4: core used to call svc-scheduling once per application, so a page with
  // interviews got slower in proportion to its size. Compare it with the same page
  // without interviews, after a warm-up so dev-mode compilation is not measured.
  it("lists a full page with interviews about as fast as without them", async () => {
    const plainUrl = "/api/applications?limit=200";
    const withInterviewsUrl = "/api/applications?include=interviews&limit=200";

    async function medianMs(path: string): Promise<number> {
      const times: number[] = [];
      for (let i = 0; i < 3; i++) {
        const start = performance.now();
        const response = await request(CORE_URL).get(path).set(authHeader(token));
        times.push(performance.now() - start);
        expect(response.status).toBe(200);
        expect(response.body.length).toBe(200);
      }
      return times.sort((a, b) => a - b)[1];
    }

    await request(CORE_URL).get("/api/applications?limit=1").set(authHeader(token));
    await request(CORE_URL).get("/api/applications?include=interviews&limit=1").set(authHeader(token));

    const plain = await medianMs(plainUrl);
    const withInterviews = await medianMs(withInterviewsUrl);

    expect(withInterviews).toBeLessThan(plain * 5 + 300);
  }, 60_000);
});
