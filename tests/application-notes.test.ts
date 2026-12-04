import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { CORE_URL, NORTHWIND_ADMIN, ACME_ADMIN, login, authHeader, queryDb } from "./helpers.js";

interface NoteRow {
  id: string;
  application_id: string;
  author_id: string;
  author_email: string;
  body: string;
  created_at: string;
}

describe("application notes list", () => {
  let token: string;
  let applicationId: string;

  beforeAll(async () => {
    token = await login(NORTHWIND_ADMIN);
    const list = await request(CORE_URL).get("/api/applications?limit=1").set(authHeader(token));
    applicationId = list.body[0].id as string;
  });

  it("lists an application's notes, newest first", async () => {
    const older = await request(CORE_URL)
      .post(`/api/applications/${applicationId}/notes`)
      .set(authHeader(token))
      .send({ body: "Older note for the list test." });
    const newer = await request(CORE_URL)
      .post(`/api/applications/${applicationId}/notes`)
      .set(authHeader(token))
      .send({ body: "Newer note for the list test." });

    // Two notes made milliseconds apart can share a created_at, and then their
    // order falls back to the random id. Move the older one back a second so
    // the newest-first check below is about timestamps, never about luck.
    queryDb(`UPDATE notes SET created_at = created_at - interval '1 second' WHERE id = '${older.body.id}';`);

    const response = await request(CORE_URL)
      .get(`/api/applications/${applicationId}/notes?limit=200`)
      .set(authHeader(token));
    expect(response.status).toBe(200);

    const notes = response.body as NoteRow[];
    const ids = notes.map((note) => note.id);
    expect(ids).toContain(older.body.id);
    expect(ids).toContain(newer.body.id);
    expect(ids.indexOf(newer.body.id)).toBeLessThan(ids.indexOf(older.body.id));

    const note = notes.find((row) => row.id === newer.body.id);
    expect(note?.application_id).toBe(applicationId);
    expect(note?.body).toBe("Newer note for the list test.");
    expect(note?.author_email).toBe(NORTHWIND_ADMIN.email);
  });

  it("supports limit and offset", async () => {
    const first = await request(CORE_URL)
      .get(`/api/applications/${applicationId}/notes?limit=1&offset=0`)
      .set(authHeader(token));
    const second = await request(CORE_URL)
      .get(`/api/applications/${applicationId}/notes?limit=1&offset=1`)
      .set(authHeader(token));
    expect(first.status).toBe(200);
    expect(first.body).toHaveLength(1);
    expect(second.body).toHaveLength(1);
    expect(second.body[0].id).not.toBe(first.body[0].id);
  });

  it("returns not found for another company's application", async () => {
    const otherToken = await login(ACME_ADMIN);
    const response = await request(CORE_URL)
      .get(`/api/applications/${applicationId}/notes`)
      .set(authHeader(otherToken));
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it("returns not found for an unknown or malformed application id", async () => {
    const unknown = await request(CORE_URL)
      .get(`/api/applications/${randomUUID()}/notes`)
      .set(authHeader(token));
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe("NOT_FOUND");

    const malformed = await request(CORE_URL)
      .get("/api/applications/not-a-uuid/notes")
      .set(authHeader(token));
    expect(malformed.status).toBe(404);
  });

  it("requires authentication", async () => {
    const response = await request(CORE_URL).get(`/api/applications/${applicationId}/notes`);
    expect(response.status).toBe(401);
  });
});
