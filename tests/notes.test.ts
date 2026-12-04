import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { CORE_URL, NORTHWIND_ADMIN, login, authHeader } from "./helpers.js";

describe("notes", () => {
  let token: string;
  let applicationId: string;

  beforeAll(async () => {
    token = await login(NORTHWIND_ADMIN);
    const list = await request(CORE_URL).get("/api/applications?limit=1").set(authHeader(token));
    applicationId = list.body[0].id as string;
  });

  it("creates a note on an application", async () => {
    const response = await request(CORE_URL)
      .post(`/api/applications/${applicationId}/notes`)
      .set(authHeader(token))
      .send({ body: "Strong candidate, move to next round." });
    expect(response.status).toBe(201);
    expect(response.body.application_id).toBe(applicationId);
    expect(response.body.body).toBe("Strong candidate, move to next round.");
  });

  it("rejects a note without a body", async () => {
    const response = await request(CORE_URL)
      .post(`/api/applications/${applicationId}/notes`)
      .set(authHeader(token))
      .send({});
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("allows creating more than one note on the same application", async () => {
    const first = await request(CORE_URL)
      .post(`/api/applications/${applicationId}/notes`)
      .set(authHeader(token))
      .send({ body: "First note." });
    const second = await request(CORE_URL)
      .post(`/api/applications/${applicationId}/notes`)
      .set(authHeader(token))
      .send({ body: "Second note." });
    expect(first.body.id).not.toBe(second.body.id);
  });
});
