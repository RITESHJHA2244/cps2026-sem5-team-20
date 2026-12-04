import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { CORE_URL, NORTHWIND_ADMIN, ACME_ADMIN, login, authHeader } from "./helpers.js";

describe("candidate tags", () => {
  let token: string;
  let acmeToken: string;

  beforeAll(async () => {
    token = await login(NORTHWIND_ADMIN);
    acmeToken = await login(ACME_ADMIN);
  });

  // Each test gets its own candidate so reruns never see leftover tags.
  async function newCandidate(): Promise<string> {
    const unique = randomUUID();
    const response = await request(CORE_URL)
      .post("/api/candidates")
      .set(authHeader(token))
      .send({ name: "Tag Test", email: `tag.${unique}@example.test` });
    return response.body.id as string;
  }

  it("adds a tag and returns it", async () => {
    const id = await newCandidate();
    const response = await request(CORE_URL)
      .post(`/api/candidates/${id}/tags`)
      .set(authHeader(token))
      .send({ tag: "python" });
    expect(response.status).toBeGreaterThanOrEqual(200);
    expect(response.status).toBeLessThan(300);
    expect(response.body).toEqual({ tag: "python" });
  });

  it("lists all of a candidate's tags", async () => {
    const id = await newCandidate();
    for (const tag of ["python", "referral"]) {
      await request(CORE_URL).post(`/api/candidates/${id}/tags`).set(authHeader(token)).send({ tag });
    }
    const response = await request(CORE_URL).get(`/api/candidates/${id}/tags`).set(authHeader(token));
    expect(response.status).toBe(200);
    expect([...response.body.tags].sort()).toEqual(["python", "referral"]);
  });

  it("returns an empty list for a candidate with no tags", async () => {
    const id = await newCandidate();
    const response = await request(CORE_URL).get(`/api/candidates/${id}/tags`).set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ tags: [] });
  });

  it("removes a tag", async () => {
    const id = await newCandidate();
    await request(CORE_URL).post(`/api/candidates/${id}/tags`).set(authHeader(token)).send({ tag: "python" });
    const removed = await request(CORE_URL).delete(`/api/candidates/${id}/tags/python`).set(authHeader(token));
    expect(removed.status).toBeGreaterThanOrEqual(200);
    expect(removed.status).toBeLessThan(300);
    const after = await request(CORE_URL).get(`/api/candidates/${id}/tags`).set(authHeader(token));
    expect(after.body.tags).not.toContain("python");
  });

  it("removes a tag that needs URL encoding", async () => {
    const id = await newCandidate();
    await request(CORE_URL).post(`/api/candidates/${id}/tags`).set(authHeader(token)).send({ tag: "c++ dev" });
    const removed = await request(CORE_URL)
      .delete(`/api/candidates/${id}/tags/${encodeURIComponent("c++ dev")}`)
      .set(authHeader(token));
    expect(removed.status).toBeLessThan(300);
    const after = await request(CORE_URL).get(`/api/candidates/${id}/tags`).set(authHeader(token));
    expect(after.body.tags).toEqual([]);
  });

  it("answers 404 when removing a tag the candidate does not have", async () => {
    const id = await newCandidate();
    const response = await request(CORE_URL).delete(`/api/candidates/${id}/tags/missing`).set(authHeader(token));
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it("accepts a tag of exactly 30 characters", async () => {
    const id = await newCandidate();
    const tag = "a".repeat(30);
    const response = await request(CORE_URL).post(`/api/candidates/${id}/tags`).set(authHeader(token)).send({ tag });
    expect(response.status).toBeLessThan(300);
    expect(response.body.tag).toBe(tag);
  });

  it("rejects a tag longer than 30 characters", async () => {
    const id = await newCandidate();
    const response = await request(CORE_URL)
      .post(`/api/candidates/${id}/tags`)
      .set(authHeader(token))
      .send({ tag: "a".repeat(31) });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("rejects an empty or missing tag", async () => {
    const id = await newCandidate();
    for (const body of [{ tag: "" }, { tag: "   " }, {}, { tag: 42 }]) {
      const response = await request(CORE_URL).post(`/api/candidates/${id}/tags`).set(authHeader(token)).send(body);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION");
    }
  });

  it("does not fail or duplicate when the same tag is added twice", async () => {
    const id = await newCandidate();
    for (let i = 0; i < 2; i++) {
      const response = await request(CORE_URL)
        .post(`/api/candidates/${id}/tags`)
        .set(authHeader(token))
        .send({ tag: "python" });
      expect(response.status).toBeLessThan(300);
    }
    const listed = await request(CORE_URL).get(`/api/candidates/${id}/tags`).set(authHeader(token));
    expect(listed.body.tags).toEqual(["python"]);
  });

  it("answers 404 for a candidate that does not exist", async () => {
    const response = await request(CORE_URL)
      .post(`/api/candidates/${randomUUID()}/tags`)
      .set(authHeader(token))
      .send({ tag: "python" });
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it("hides another company's candidate", async () => {
    const id = await newCandidate();
    await request(CORE_URL).post(`/api/candidates/${id}/tags`).set(authHeader(token)).send({ tag: "python" });

    const read = await request(CORE_URL).get(`/api/candidates/${id}/tags`).set(authHeader(acmeToken));
    expect(read.status).toBe(404);
    const add = await request(CORE_URL)
      .post(`/api/candidates/${id}/tags`)
      .set(authHeader(acmeToken))
      .send({ tag: "intruder" });
    expect(add.status).toBe(404);
    const remove = await request(CORE_URL).delete(`/api/candidates/${id}/tags/python`).set(authHeader(acmeToken));
    expect(remove.status).toBe(404);

    const owner = await request(CORE_URL).get(`/api/candidates/${id}/tags`).set(authHeader(token));
    expect(owner.body.tags).toEqual(["python"]);
  });

  it("requires a token", async () => {
    const id = await newCandidate();
    const response = await request(CORE_URL).get(`/api/candidates/${id}/tags`);
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });
});
