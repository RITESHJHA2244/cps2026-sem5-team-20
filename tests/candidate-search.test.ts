import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { CORE_URL, NORTHWIND_ADMIN, ACME_ADMIN, login, authHeader } from "./helpers.js";

describe("candidate search", () => {
  let northwindToken: string;
  let acmeToken: string;

  beforeAll(async () => {
    northwindToken = await login(NORTHWIND_ADMIN);
    acmeToken = await login(ACME_ADMIN);
  });

  it("finds a seeded candidate by name", async () => {
    const response = await request(CORE_URL)
      .get("/api/candidates/search")
      .query({ q: "Priya Raman" })
      .set(authHeader(northwindToken));
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.some((c: { name: string }) => c.name === "Priya Raman")).toBe(true);
  });

  it("handles an apostrophe in the search query (O'Brien) without 500", async () => {
    const suffix = Date.now();
    const uniqueEmail = `obrien.${suffix}@example.test`;
    const created = await request(CORE_URL)
      .post("/api/candidates")
      .set(authHeader(northwindToken))
      .send({ name: `Liam O'Brien-${suffix}`, email: uniqueEmail });
    expect(created.status).toBe(201);

    const response = await request(CORE_URL)
      .get("/api/candidates/search")
      .query({ q: `O'Brien-${suffix}` })
      .set(authHeader(northwindToken));
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.some((c: { email: string }) => c.email === uniqueEmail)).toBe(true);
  });

  it("handles a lone double quote and a lone backslash", async () => {
    const quoteRes = await request(CORE_URL)
      .get("/api/candidates/search")
      .query({ q: '"' })
      .set(authHeader(northwindToken));
    expect(quoteRes.status).toBe(200);
    expect(Array.isArray(quoteRes.body)).toBe(true);

    const backslashRes = await request(CORE_URL)
      .get("/api/candidates/search")
      .query({ q: "\\" })
      .set(authHeader(northwindToken));
    expect(backslashRes.status).toBe(200);
    expect(Array.isArray(backslashRes.body)).toBe(true);
  });

  it("neutralizes SQL injection attempts like ' OR 1=1 --", async () => {
    const response = await request(CORE_URL)
      .get("/api/candidates/search")
      .query({ q: "' OR 1=1 --" })
      .set(authHeader(northwindToken));
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBe(0);
  });

  it("escapes LIKE wildcards such as % and _", async () => {
    const tag = Date.now();
    const literalEmail = `literal.${tag}@example.test`;
    const wildEmail = `wild.${tag}@example.test`;

    await request(CORE_URL)
      .post("/api/candidates")
      .set(authHeader(northwindToken))
      .send({ name: `Score 100%_${tag}`, email: literalEmail });

    await request(CORE_URL)
      .post("/api/candidates")
      .set(authHeader(northwindToken))
      .send({ name: `Score 1000X${tag}`, email: wildEmail });

    const response = await request(CORE_URL)
      .get("/api/candidates/search")
      .query({ q: `100%_${tag}` })
      .set(authHeader(northwindToken));
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.some((c: { email: string }) => c.email === literalEmail)).toBe(true);
    expect(response.body.some((c: { email: string }) => c.email === wildEmail)).toBe(false);
  });

  it("only returns candidates from the caller's company", async () => {
    const uniqueName = `AcmeSecret-${Date.now()}`;
    const created = await request(CORE_URL)
      .post("/api/candidates")
      .set(authHeader(acmeToken))
      .send({ name: uniqueName, email: `${uniqueName}@acme.test` });
    expect(created.status).toBe(201);

    const northwindRes = await request(CORE_URL)
      .get("/api/candidates/search")
      .query({ q: uniqueName })
      .set(authHeader(northwindToken));
    expect(northwindRes.status).toBe(200);
    expect(northwindRes.body.length).toBe(0);
  });
});
