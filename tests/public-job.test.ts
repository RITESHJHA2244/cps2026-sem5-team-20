import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { CORE_URL, NORTHWIND_ADMIN, login, authHeader } from "./helpers.js";

describe("public job page data", () => {
  let jobId: string;

  beforeAll(async () => {
    const token = await login(NORTHWIND_ADMIN);
    const created = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(token))
      .send({ title: "Public apply test job", description: "Shown on the apply page." });
    jobId = created.body.id as string;
  });

  it("returns the title, description and status without a token", async () => {
    const response = await request(CORE_URL).get(`/public/jobs/${jobId}`);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      id: jobId,
      title: "Public apply test job",
      description: "Shown on the apply page.",
      status: "open",
    });
  });

  it("returns 404 for a job that does not exist", async () => {
    const response = await request(CORE_URL).get(`/public/jobs/${randomUUID()}`);
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it("returns 404, not 500, for a malformed id", async () => {
    const response = await request(CORE_URL).get("/public/jobs/not-a-uuid");
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });
});
