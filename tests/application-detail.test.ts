import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { CORE_URL, NORTHWIND_ADMIN, ACME_ADMIN, login, authHeader } from "./helpers.js";

describe("application detail", () => {
  let token: string;
  let application: { id: string; candidate_id: string; job_id: string; stage: string };

  beforeAll(async () => {
    token = await login(NORTHWIND_ADMIN);
    const list = await request(CORE_URL).get("/api/applications?limit=1").set(authHeader(token));
    application = list.body[0];
  });

  it("returns one application with its candidate and job", async () => {
    const response = await request(CORE_URL)
      .get(`/api/applications/${application.id}`)
      .set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body.id).toBe(application.id);
    expect(response.body.stage).toBe(application.stage);
    expect(response.body.created_at).toBeDefined();
    expect(response.body.updated_at).toBeDefined();

    const candidate = await request(CORE_URL)
      .get(`/api/candidates/${application.candidate_id}`)
      .set(authHeader(token));
    expect(response.body.candidate).toEqual({
      id: application.candidate_id,
      name: candidate.body.name,
      email: candidate.body.email,
    });

    expect(response.body.job.id).toBe(application.job_id);
    expect(typeof response.body.job.title).toBe("string");
  });

  it("shows the new stage after the application moves", async () => {
    const target = application.stage === "screening" ? "interview" : "screening";
    try {
      const moved = await request(CORE_URL)
        .patch(`/api/applications/${application.id}`)
        .set(authHeader(token))
        .send({ stage: target });
      expect(moved.status).toBe(200);

      const response = await request(CORE_URL)
        .get(`/api/applications/${application.id}`)
        .set(authHeader(token));
      expect(response.body.stage).toBe(target);
    } finally {
      // Put the stage back so other test files see the seeded data.
      await request(CORE_URL)
        .patch(`/api/applications/${application.id}`)
        .set(authHeader(token))
        .send({ stage: application.stage });
    }
  });

  it("returns not found for another company's application", async () => {
    const otherToken = await login(ACME_ADMIN);
    const response = await request(CORE_URL)
      .get(`/api/applications/${application.id}`)
      .set(authHeader(otherToken));
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it("returns not found for an unknown or malformed id", async () => {
    const unknown = await request(CORE_URL)
      .get(`/api/applications/${randomUUID()}`)
      .set(authHeader(token));
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe("NOT_FOUND");

    const malformed = await request(CORE_URL)
      .get("/api/applications/not-a-uuid")
      .set(authHeader(token));
    expect(malformed.status).toBe(404);
  });

  it("requires authentication", async () => {
    const response = await request(CORE_URL).get(`/api/applications/${application.id}`);
    expect(response.status).toBe(401);
  });
});
