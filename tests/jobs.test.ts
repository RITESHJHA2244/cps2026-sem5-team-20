import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { CORE_URL, NORTHWIND_ADMIN, ACME_ADMIN, login, authHeader } from "./helpers.js";

describe("jobs", () => {
  let token: string;

  beforeAll(async () => {
    token = await login(NORTHWIND_ADMIN);
  });

  it("lists jobs for the authenticated company", async () => {
    const response = await request(CORE_URL).get("/api/jobs").set(authHeader(token));
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
  });

  it("respects the limit parameter", async () => {
    const response = await request(CORE_URL).get("/api/jobs?limit=3").set(authHeader(token));
    expect(response.status).toBe(200);
    expect(response.body.length).toBeLessThanOrEqual(3);
  });

  it("creates a job with default status and headcount", async () => {
    const response = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(token))
      .send({ title: "Platform Engineer" });
    expect(response.status).toBe(201);
    expect(response.body.title).toBe("Platform Engineer");
    expect(response.body.status).toBe("open");
    expect(response.body.headcount).toBe(1);
  });

  it("creates a job with explicit status and headcount", async () => {
    const response = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(token))
      .send({ title: "Staff Engineer", status: "closed", headcount: 3 });
    expect(response.status).toBe(201);
    expect(response.body.status).toBe("closed");
    expect(response.body.headcount).toBe(3);
  });

  it("rejects a job without a title", async () => {
    const response = await request(CORE_URL).post("/api/jobs").set(authHeader(token)).send({});
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION");
  });

  it("shows a created job in a subsequent list", async () => {
    const created = await request(CORE_URL)
      .post("/api/jobs")
      .set(authHeader(token))
      .send({ title: "Site Reliability Engineer" });
    const list = await request(CORE_URL).get("/api/jobs?limit=200").set(authHeader(token));
    const ids = (list.body as { id: string }[]).map((job) => job.id);
    expect(ids).toContain(created.body.id);
  });

  describe("open and closed status", () => {
    async function createJob(title: string): Promise<string> {
      const created = await request(CORE_URL).post("/api/jobs").set(authHeader(token)).send({ title });
      return created.body.id as string;
    }

    it("closes and reopens a job", async () => {
      const id = await createJob("Closable Engineer");
      const closed = await request(CORE_URL)
        .patch(`/api/jobs/${id}`)
        .set(authHeader(token))
        .send({ status: "closed" });
      expect(closed.status).toBe(200);
      expect(closed.body.id).toBe(id);
      expect(closed.body.status).toBe("closed");

      const reopened = await request(CORE_URL)
        .patch(`/api/jobs/${id}`)
        .set(authHeader(token))
        .send({ status: "open" });
      expect(reopened.status).toBe(200);
      expect(reopened.body.status).toBe("open");
    });

    it("rejects an invalid status", async () => {
      const id = await createJob("Invalid Status Engineer");
      const response = await request(CORE_URL)
        .patch(`/api/jobs/${id}`)
        .set(authHeader(token))
        .send({ status: "paused" });
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION");
    });

    it("returns not found for an unknown or malformed job id", async () => {
      const unknown = await request(CORE_URL)
        .patch(`/api/jobs/${randomUUID()}`)
        .set(authHeader(token))
        .send({ status: "closed" });
      expect(unknown.status).toBe(404);
      expect(unknown.body.error.code).toBe("NOT_FOUND");

      const malformed = await request(CORE_URL)
        .patch("/api/jobs/not-a-uuid")
        .set(authHeader(token))
        .send({ status: "closed" });
      expect(malformed.status).toBe(404);
    });

    it("does not let another company change a job", async () => {
      const id = await createJob("Northwind Only Engineer");
      const otherToken = await login(ACME_ADMIN);
      const response = await request(CORE_URL)
        .patch(`/api/jobs/${id}`)
        .set(authHeader(otherToken))
        .send({ status: "closed" });
      expect(response.status).toBe(404);

      const list = await request(CORE_URL).get("/api/jobs?limit=200").set(authHeader(token));
      const job = (list.body as { id: string; status: string }[]).find((j) => j.id === id);
      expect(job?.status).toBe("open");
    });

    it("requires authentication", async () => {
      const response = await request(CORE_URL).patch(`/api/jobs/${randomUUID()}`).send({ status: "closed" });
      expect(response.status).toBe(401);
    });

    it("filters the list by status", async () => {
      const id = await createJob("Filter Engineer");
      await request(CORE_URL).patch(`/api/jobs/${id}`).set(authHeader(token)).send({ status: "closed" });

      const closed = await request(CORE_URL).get("/api/jobs?status=closed&limit=200").set(authHeader(token));
      expect(closed.status).toBe(200);
      expect(closed.body.length).toBeGreaterThan(0);
      for (const job of closed.body as { status: string }[]) {
        expect(job.status).toBe("closed");
      }
      expect((closed.body as { id: string }[]).map((j) => j.id)).toContain(id);

      const open = await request(CORE_URL).get("/api/jobs?status=open&limit=200").set(authHeader(token));
      expect(open.status).toBe(200);
      for (const job of open.body as { status: string }[]) {
        expect(job.status).toBe("open");
      }
      expect((open.body as { id: string }[]).map((j) => j.id)).not.toContain(id);
    });

    it("rejects an unknown status filter", async () => {
      const response = await request(CORE_URL).get("/api/jobs?status=bogus").set(authHeader(token));
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION");
    });
  });

  it("pages through jobs without repeating or skipping any", async () => {
    // Seeded jobs share one created_at, so the order needs a tie-breaker.
    // Touch a job first: an UPDATE moves its row, which is what reshuffled ties.
    const first = await request(CORE_URL).get("/api/jobs?limit=1").set(authHeader(token));
    const touchedId = first.body[0].id as string;
    await request(CORE_URL).patch(`/api/jobs/${touchedId}`).set(authHeader(token)).send({ status: "open" });

    const all = await request(CORE_URL).get("/api/jobs?limit=200").set(authHeader(token));
    const pageSize = 7;
    const paged: string[] = [];
    for (let offset = 0; offset < all.body.length; offset += pageSize) {
      const page = await request(CORE_URL)
        .get(`/api/jobs?limit=${pageSize}&offset=${offset}`)
        .set(authHeader(token));
      paged.push(...(page.body as { id: string }[]).map((job) => job.id));
    }
    expect(paged).toEqual((all.body as { id: string }[]).map((job) => job.id));
  });
});
